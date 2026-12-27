using System;
using System.Collections.Generic;
using System.Runtime.InteropServices.ComTypes;
using System.Runtime.InteropServices;

internal sealed class Slides {
    dynamic show, deck;
    readonly string file;
    readonly int index;
    readonly bool wps;
    public readonly string Title;
    public int Page { get { return (int)show.View.Slide.SlideID; } }
    public int Position {get{return (int)show.View.Slide.SlideIndex;}}
    public int Count {get{return (int)deck.Slides.Count;}}
    public bool Available {
        get {
            try {
                return (string)show.Presentation.FullName==file && (int)show.IsFullScreen!=0 &&
                  (int)show.View.State==1 && Page>0;
            } catch { return false; }
        }
    }
    Slides(object window, bool isWps) {
        show=window;
        deck=show.Presentation;
        wps=isWps;
        string name=(string)deck.Name;
        file=(string)deck.FullName;
        if(!name.EndsWith(".pptx",StringComparison.OrdinalIgnoreCase)||!Available)
            throw new InvalidOperationException();
        Title=(wps?"WPS":"Microsoft PowerPoint")+" · "+name;
        index=Page;
    }
    public override string ToString(){return Title;}

    static void AddShows(object application,List<Slides> result){
        dynamic app=application;
        string path=(string)app.Path;
        bool isWps=path.IndexOf("Kingsoft",StringComparison.OrdinalIgnoreCase)>=0 ||
                   path.IndexOf("WPS Office",StringComparison.OrdinalIgnoreCase)>=0;
        dynamic shows=app.SlideShowWindows;
        int count=shows.Count;
        for(int i=1;i<=count;i++){
            try{
                var item=new Slides((object)shows.Item(i),isWps);
                if(!result.Exists(s=>s.wps==item.wps && String.Equals(s.file,item.file,StringComparison.OrdinalIgnoreCase)))
                    result.Add(item);
            }catch(COMException){}catch(InvalidOperationException){}catch(Microsoft.CSharp.RuntimeBinder.RuntimeBinderException){}
        }
    }

    [DllImport("ole32.dll")] static extern int GetRunningObjectTable(int reserved,out IRunningObjectTable table);
    [DllImport("ole32.dll")] static extern int CreateBindCtx(int reserved,out IBindCtx context);
    // WPS may register both application IDs. In that case obtain PowerPoint
    // through an already running PPTX. Never open files or start either app.
    static void FindOffice(List<Slides> result){
        IRunningObjectTable table; IBindCtx context;
        if(GetRunningObjectTable(0,out table)!=0||CreateBindCtx(0,out context)!=0)return;
        IEnumMoniker running;table.EnumRunning(out running);
        var entry=new IMoniker[1];
        while(running.Next(1,entry,IntPtr.Zero)==0){
            try{
                string name;entry[0].GetDisplayName(context,null,out name);
                if(String.IsNullOrEmpty(name)||!name.EndsWith(".pptx",StringComparison.OrdinalIgnoreCase))continue;
                object doc;if(table.GetObject(entry[0],out doc)!=0||doc==null)continue;
                dynamic document=doc;
                AddShows((object)document.Application,result);
                if(result.Exists(s=>!s.wps))return;
            }catch(COMException){}catch(Microsoft.CSharp.RuntimeBinder.RuntimeBinderException){}
        }
    }
    public static List<Slides> Running(){
        var result=new List<Slides>();
        foreach(string id in new[]{"PowerPoint.Application","KWPP.Application","WPP.Application"}){
            try{AddShows(Marshal.GetActiveObject(id),result);}
            catch(COMException){}catch(Microsoft.CSharp.RuntimeBinder.RuntimeBinderException){}
        }
        if(!result.Exists(s=>!s.wps)){
            try{FindOffice(result);}catch(COMException){}
        }
        result.Sort((a,b)=>StringComparer.OrdinalIgnoreCase.Compare(a.Title,b.Title));
        return result;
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
                        if(!wps||!Int32.TryParse(parts[1],out slideNumber)||slideNumber<1||slideNumber>total)return "unsupported";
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