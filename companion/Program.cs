using System;
using System.Drawing;
using System.Globalization;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

internal sealed class WpsWindow : Form {
    const string Prefix="http://127.0.0.1:47682/wps/";
    const string Origin="https://googlemeet-two.vercel.app";
    readonly HttpListener listener=new HttpListener();
    readonly Label info=new Label(), heading=new Label();
    readonly Button allow=new Button(),stop=new Button();
    readonly System.Windows.Forms.Timer tick=new System.Windows.Forms.Timer{Interval=500};
    readonly bool chinese=CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="zh";
    WebSocket socket;
    Slides slides;
    bool approved;
    DateTime deadline,liveUntil,nextAction;
    string student;
    string T(string pt,string zh){return chinese?zh:pt;}

    [STAThread] static void Main(){
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new WpsWindow());
    }
    public WpsWindow(){
        Text="Aula Global  ·  WPS";
        Font=new Font("Microsoft YaHei UI",10);
        ClientSize=new Size(500,288);
        BackColor=Color.White;
        StartPosition=FormStartPosition.CenterScreen;
        FormBorderStyle=FormBorderStyle.FixedDialog; MaximizeBox=false;
        heading.SetBounds(22,16,455,39);
        heading.Font=new Font(Font.FontFamily,14,FontStyle.Bold);
        heading.ForeColor=Color.FromArgb(76,52,192);
        info.SetBounds(22,60,455,151);
        info.AutoEllipsis=true;info.UseMnemonic=false;
        allow.SetBounds(255,225,220,42);
        allow.BackColor=Color.FromArgb(88,65,210);allow.ForeColor=Color.White;
        allow.FlatStyle=FlatStyle.Flat;
        allow.Text=T("Autorizar por 15 min","允许控制 15 分钟");
        stop.SetBounds(22,225,211,42);
        stop.Text=T("Interromper","停止控制");
        Controls.AddRange(new Control[]{heading,info,stop,allow});
        allow.Click+=delegate{
            var request=socket;
            // Defer COM work until the native input callback has returned.
            BeginInvoke(new Action(delegate{
            if(socket!=request||socket==null||slides==null||approved)return;
            if(!slides.SameSlide||Expired()){Disconnect();return;}
            approved=true;allow.Enabled=false;
            deadline=DateTime.UtcNow.AddMinutes(15);
            heading.Text=T("Controle ativo","正在控制");
            info.Text=student+"\n"+slides.Title+"\n\n"+T("Apenas cliques e navegação nos slides. Para retomar, clique em Interromper ou feche esta janela.","仅允许点击幻灯片和翻页。点击“停止控制”或关闭此窗口即可收回控制权。");
            stop.Focus();
            }));
        };
        stop.Click+=delegate{Disconnect();};
        tick.Tick+=delegate{if(socket!=null&&(Expired()||(slides!=null&&!slides.Available)))Disconnect();};
        Shown+=async delegate{await Listen();};
        FormClosing+=delegate{tick.Stop();listener.Close();Disconnect();};
        ResetLabels();
    }
    void ResetLabels(){
        allow.Enabled=stop.Enabled=false;
        heading.Text=T("Aguardando o Aula Global","等待课堂连接");
        info.Text=T("1. Abra um PPTX no WPS e inicie a apresentação em tela cheia.\n2. No Aula Global, compartilhe a janela dos slides.\n3. Escolha “Controle WPS” e selecione um aluno.\n\nVolte aqui para conferir o código e autorizar.","1. 在 WPS 中全屏放映 PPTX 文件。\n2. 在课堂中共享放映窗口。\n3. 点击“WPS 控制”，选择一名学生。\n\n请返回此窗口核对配对码并授权。");
    }
    bool Expired(){return DateTime.UtcNow>=deadline||DateTime.UtcNow>=liveUntil;}
    void Disconnect(){
        var previous=socket;socket=null;approved=false;slides=null;student=null;
        if(previous!=null){try{previous.Abort();previous.Dispose();}catch{}}
        if(!IsDisposed)ResetLabels();
    }
    async Task Listen(){
        try{
            listener.Prefixes.Add(Prefix);listener.Start();tick.Start();
            while(listener.IsListening){
                var request=await listener.GetContextAsync();
                var r=request.Request;
                if(!r.IsWebSocketRequest||r.Headers["Origin"]!=Origin||r.RawUrl!="/wps/"||
                   r.UserHostName!="127.0.0.1:47682"||!IPAddress.IsLoopback(r.RemoteEndPoint.Address)||socket!=null){
                    request.Response.StatusCode=403;request.Response.Close();continue;
                }
                try{
                    var client=(await request.AcceptWebSocketAsync(null)).WebSocket;
                    if(IsDisposed){client.Dispose();return;}
                    socket=client;deadline=liveUntil=DateTime.UtcNow.AddSeconds(8);
                    await Serve(client);
                }catch(Exception){if(!IsDisposed)Disconnect();}
            }
        }catch(Exception){
            if(IsDisposed||Disposing)return;
            heading.Text=T("Não foi possível iniciar","无法启动");
            info.Text=T("Feche outras cópias deste auxiliar. A porta local 47682 precisa estar disponível.","请关闭其他助手窗口，并确保本地端口 47682 可用。");
        }
    }
    async Task Serve(WebSocket client){
        byte[] data=new byte[512];
        try{
            while(client==socket&&client.State==WebSocketState.Open){
                var r=await client.ReceiveAsync(new ArraySegment<byte>(data),CancellationToken.None);
                if(client!=socket||Expired()||!r.EndOfMessage||r.MessageType!=WebSocketMessageType.Text)break;
                liveUntil=DateTime.UtcNow.AddSeconds(18);
                string reply=ProcessRequest(Encoding.UTF8.GetString(data,0,r.Count));
                await client.SendAsync(new ArraySegment<byte>(Encoding.UTF8.GetBytes(reply)),WebSocketMessageType.Text,true,CancellationToken.None);
                if(reply=="invalid"||reply=="noshow")break;
            }
        }finally{if(client==socket)Disconnect();}
    }
    string ProcessRequest(string message){
        if(slides==null){
            if(!message.StartsWith("hello:",StringComparison.Ordinal)||message.Length<7||message.Length>86)return "invalid";
            try{slides=new Slides();}catch{return "noshow";}
            string code=Guid.NewGuid().ToString("N").Substring(0,6).ToUpperInvariant();
            student=System.Text.RegularExpressions.Regex.Replace(message.Substring(6),@"[\p{C}\p{Zl}\p{Zp}]","").Trim();
            if(student.Length==0)return "invalid";
            deadline=DateTime.UtcNow.AddSeconds(90);
            heading.Text=T("Confirme o código  ","请核对配对码  ")+code;
            info.Text=T("Aluno: ","学生：")+student+"\n"+T("Arquivo: ","文件：")+slides.Title+"\n\n"+
              T("Autorize somente se o código, o aluno e a apresentação coincidirem com a sala. Acesso apenas a cliques e troca de slides.","仅在配对码、学生和演示文件均与课堂一致时授权。仅允许点击和翻页。");
            stop.Enabled=allow.Enabled=true;
            WindowState=FormWindowState.Normal;Activate();stop.Focus();
            return "pair:"+code;
        }
        if(!slides.Available)return "noshow";
        if(message=="ping")return approved?State("ready"):"waiting";
        if(!approved)return "invalid";
        string[] p=message.Split(':');int page;
        if(p.Length<3||!Int32.TryParse(p[1],out page))return "invalid";
        if(DateTime.UtcNow<nextAction)return State("busy");
        nextAction=DateTime.UtcNow.AddMilliseconds(280);
        try{
            if(p.Length==3&&p[0]=="step"&&(p[2]=="1"||p[2]=="-1"))
                return State(slides.Step(page,p[2]=="1"?1:-1));
            if(p.Length==5&&p[0]=="click"){
                double x,y,ratio;
                if(Number(p[2],out x)&&Number(p[3],out y)&&Number(p[4],out ratio))
                    return State(slides.Click(page,x,y,ratio));
            }
        }catch{return "noshow";}
        return "invalid";
    }
    string State(string result){return result+":"+slides.Page+":"+slides.Position+":"+slides.Count;}
    static bool Number(string value,out double n){
        return Double.TryParse(value,NumberStyles.Float,CultureInfo.InvariantCulture,out n)&&!Double.IsNaN(n)&&!Double.IsInfinity(n);
    }
}
