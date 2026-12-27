using System;
using System.Runtime.InteropServices;

internal sealed class Slides {
    dynamic show, deck;
    readonly string file;
    readonly int index;
    public readonly string Title;
    public int Page { get { return (int)show.View.Slide.SlideID; } }
    public int Position {get{return (int)show.View.Slide.SlideIndex;}}
    public int Count {get{return (int)deck.Slides.Count;}}
    public bool Available {
        get {
            try {
                return (string)show.Presentation.FullName==file && (int)show.IsFullScreen!=0 &&
                  (int)show.View.State==1 && Page>0 && (int)deck.Application.SlideShowWindows.Count==1;
            } catch { return false; }
        }
    }
    public Slides() {
        dynamic app=Marshal.GetActiveObject("KWPP.Application");
        if((int)app.SlideShowWindows.Count!=1)throw new InvalidOperationException();
        show=app.SlideShowWindows.Item(1);
        deck=show.Presentation;
        Title=(string)deck.Name;
        file=(string)deck.FullName;
        if(!Title.EndsWith(".pptx",StringComparison.OrdinalIgnoreCase)||!Available)
            throw new InvalidOperationException();
        index=Page;
    }
    public string Step(int page,int step){
        if(!Available||Page!=page)return "stale";
        int dest=Position+step;
        if((step!=1&&step!=-1)||dest<1||dest>Count)return "outside";
        show.View.GotoSlide(dest);
        return "ok";
    }
    public bool SameSlide {get{return Available && Page==index;}}
    // x and y are fractions of the shared frame, not desktop coordinates.
    public string Click(int page,double x,double y,double ratio) {
        if(!Available||Page!=page)return "stale";
        if(!(x>=0&&x<=1&&y>=0&&y<=1&&ratio>0.2&&ratio<6))return "outside";
        double w=deck.PageSetup.SlideWidth,h=deck.PageSetup.SlideHeight;
        double scale=Math.Min(ratio/w,1.0/h);
        double px=(x*ratio-ratio/2)/scale+w/2,py=(y-0.5)/scale+h/2;
        if(px<0||py<0||px>w||py>h)return "outside";
        dynamic slide=show.View.Slide;
        int total=deck.Slides.Count,current=slide.SlideIndex;
        // Examine the foremost shape at the click. Do not execute arbitrary
        // hyperlinks, files, macros, embedded programs or desktop input.
        for(int i=(int)slide.Shapes.Count;i>0;i--){
            dynamic shape=slide.Shapes.Item(i);
            if((int)shape.Visible==0)continue;
            if(px<shape.Left||px>shape.Left+shape.Width||py<shape.Top||py>shape.Top+shape.Height)continue;
            dynamic action=shape.ActionSettings.Item(1);
            int kind=action.Action;
            if(kind==0){
                if((int)shape.Type==6)return "unsupported";
                continue;
            }
            int destination=0;
            switch(kind){
                case 1: destination=current+1;break;
                case 2: destination=current-1;break;
                case 3: destination=1;break;
                case 4: destination=total;break;
                case 7:
                    dynamic link=action.Hyperlink;
                    if(!String.IsNullOrWhiteSpace((string)link.Address))return "unsupported";
                    string[] parts=((string)link.SubAddress).Split(',');
                    int slideId,slideNumber;
                    if(parts.Length<2||!Int32.TryParse(parts[0],out slideId))return "unsupported";
                    // WPS can return internal link IDs offset from the view's SlideID.
                    try{destination=deck.Slides.FindBySlideID(slideId).SlideIndex;}
                    catch{
                        if(!Int32.TryParse(parts[1],out slideNumber)||slideNumber<1||slideNumber>total)return "unsupported";
                        destination=slideNumber;
                    }
                    break;
                default:return "unsupported";
            }
            if(destination<1||destination>total||Page!=page)return "outside";
            show.View.GotoSlide(destination);
            return "ok";
        }
        if(Page!=page)return "stale";
        if((int)slide.TimeLine.InteractiveSequences.Count>0)return "unsupported";
        if((int)slide.SlideShowTransition.AdvanceOnClick==0)return "unsupported";
        if(current==total && (int)show.View.GetClickIndex()>=(int)show.View.GetClickCount())return "outside";
        show.View.Next();
        return "ok";
    }
}