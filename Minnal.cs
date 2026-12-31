using System;
using System.Drawing;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Windows.Forms;
using System.Runtime.InteropServices;

partial class Minnal : Form {
  delegate bool Visitor(IntPtr h, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(Visitor callback, IntPtr data);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder title,int size);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder name,int size);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h,int cmd);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h,int id,uint mods,uint vk);
  [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h,int id);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

  readonly string tag="Minnal AI "+Guid.NewGuid().ToString("N").Substring(0,12);
  readonly MinnalPointer pointer=new MinnalPointer();
  readonly Process node=new Process();
  readonly Timer timer=new Timer();
  readonly Button mic=new Button(),stop=new Button(),expand=new Button();
  readonly Label state=new Label(),quota=new Label();
  IntPtr window;
  bool escape, closing, busy;
  int ticks;
  protected override bool ShowWithoutActivation {get{return true;}}
  void Style(Button b,string label,int x,int w,Action action){
    b.Text=label;b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;
    b.BackColor=Color.FromArgb(47,54,62); b.ForeColor=Color.White;
    b.SetBounds(x,8,w,40);b.Click+=delegate{action();};Controls.Add(b);
  }
  void Send(string message){
    if(!closing&&!node.HasExited)try{node.StandardInput.WriteLine(message);}catch(IOException){}
  }
  void RestoreMain(){
    Finish("cancel");
    if(window==IntPtr.Zero)return;
    ShowWindow(window,9);SetForegroundWindow(window);Hide();
  }
  void Status(string line){
    if(line.StartsWith("click|")){FindControl(line);return;}
    if(line=="abort"){Finish("cancel");return;}
    if(line.StartsWith("follow|")){pointer.Follow(line.Substring(7),window);return;}
    if(line=="mini"&&window!=IntPtr.Zero)ShowWindow(window,6);
    if(!line.StartsWith("ui|"))return;
    string[] parts=line.Split('|');
    if(parts.Length!=4)return;
    busy=parts[1]=="busy";
    if(busy&&!escape)escape=RegisterHotKey(Handle,1,0x4000,27);
    if(!busy&&escape){UnregisterHotKey(Handle,1);escape=false;}
    if(parts[2]=="Stopped")pointer.Cancel();
    state.Text=parts[2];
    quota.Text=parts[3];
    mic.Text=parts[2]=="Listening..."?"Finish":"Mic";
    stop.Text=escape?"Stop  Esc":"Stop";
    if(parts[2]=="Review action" || parts[2]=="Answer ready")RestoreMain();
  }
  protected override void WndProc(ref Message m){
    if(m.Msg==0x0312&&m.WParam.ToInt32()==1){Finish("cancel");Send("stop");return;}
    base.WndProc(ref m);
  }
  void Tick(object sender,EventArgs e){
    if(node.HasExited){MessageBox.Show("Minnal could not start. Check Node.js 22.12+ and Chrome.");Cleanup();return;}
    if(window==IntPtr.Zero){
      EnumWindows(delegate(IntPtr h,IntPtr d){
        var title=new StringBuilder(256);var cls=new StringBuilder(128);
        GetWindowText(h,title,256);GetClassName(h,cls,128);
        if(title.ToString().Contains(tag)&&cls.ToString().StartsWith("Chrome_WidgetWin")){
          window=h;return false;
        }
        return true;
      },IntPtr.Zero);
      if(++ticks>200&&window==IntPtr.Zero){MessageBox.Show("Could not find the Minnal Chrome window. Try Start.cmd again.");Cleanup();}
      return;
    }
    if(!IsWindow(window)){Cleanup();return;}
    Track();
    if(IsIconic(window)){
      var area=Screen.FromHandle(window).WorkingArea;
      Location=new Point(area.Left+(area.Width-Width)/2,area.Top+12);
      if(!Visible)Show();
    }else if(Visible)Hide();
  }
  public Minnal(bool test=false){
    Text="Minnal controls";TopMost=true;FormBorderStyle=FormBorderStyle.None;
    ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;
    ClientSize=new Size(464,56);BackColor=Color.FromArgb(22,28,34);
    Font=new Font("Segoe UI",10);
    Style(mic,"Mic",8,83,delegate{if(confirming)ConfirmControl();else if(actionId==null)Send("mic");});
    mic.BackColor=Color.FromArgb(187,250,118);mic.ForeColor=Color.Black;
    Style(stop,"Stop",308,82,delegate{Finish("cancel");Send("stop");});
    Style(expand,"Open",397,59,RestoreMain);
    state.SetBounds(99,6,205,23);quota.SetBounds(99,29,205,21);
    state.ForeColor=Color.White;quota.ForeColor=Color.LightSteelBlue;
    state.AutoEllipsis=quota.AutoEllipsis=true;state.Text="Minnal AI";quota.Text="Local";
    Controls.Add(state);Controls.Add(quota);
    IntPtr handle=Handle;
    node.StartInfo=new ProcessStartInfo("node.exe","server.js --desktop "+tag.Substring("Minnal AI ".Length)+(test?" --test-mode":"")){
      WorkingDirectory=AppDomain.CurrentDomain.BaseDirectory,UseShellExecute=false,
      CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,
      StandardOutputEncoding=Encoding.UTF8
    };
    node.OutputDataReceived+=delegate(object sender,DataReceivedEventArgs e){
      if(e.Data!=null&&!closing&&IsHandleCreated)try{BeginInvoke(new Action<string>(Status),e.Data);}catch(InvalidOperationException){}
    };
    node.Start();node.BeginOutputReadLine();
    timer.Interval=150;timer.Tick+=Tick;timer.Start();
    FormClosed+=delegate{Cleanup();};
  }
  public void Cleanup(){
    if(closing)return;closing=true;timer.Stop();pointer.Dispose();
    if(escape)UnregisterHotKey(Handle,1);
    if(!node.HasExited)node.StandardInput.Close();
    Application.ExitThread();
  }
  [STAThread] static void Main(string[] args){
    SetProcessDPIAware();Application.EnableVisualStyles();
    if(args.Length==1&&args[0]=="--test-bar"){
      using(var fake=new Form()){
        var bar=new Minnal(true);
        bar.window=fake.Handle;
        var test=new Timer();test.Interval=650;int step=0;
        test.Tick+=delegate{
          if(step==0){ShowWindow(fake.Handle,5);ShowWindow(fake.Handle,6);}
          if(step==1){
            if(!bar.Visible)Environment.Exit(11);
            bar.expand.PerformClick();
          }
          if(step==2){
            if(bar.Visible||IsIconic(fake.Handle))Environment.Exit(12);
            bar.Cleanup();Environment.Exit(0);
          }
          step++;
        };
        test.Start();Application.Run(fake);
      }
      return;
    }
    if(args.Length==1&&args[0]=="--test-control"){TestControl();return;}
    if(args.Length==1&&args[0]=="--self-test"){
      using(var p=new MinnalPointer()){
        var h=p.Handle;
        using(var b=new Bitmap(p.Width,p.Height)){
          p.DrawToBitmap(b,p.ClientRectangle);
          if(b.GetPixel(10,16).R>50)Environment.Exit(2);
        }
        double last=0;
        for(int i=0;i<=100;i++){
          double pos=MinnalPointer.Ease(i/100.0);
          if(pos<last||pos>1)Environment.Exit(3);
          last=pos;
        }
        if(last!=1)Environment.Exit(4);
      }
      return;
    }
    try{var bar=new Minnal();Application.Run();bar.Cleanup();}
    catch(Exception e){MessageBox.Show(e.Message,"Minnal AI");}
  }
}
