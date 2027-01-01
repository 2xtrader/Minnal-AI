using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

// A visual marker only. Never captures input or moves the system cursor.
sealed class MinnalPointer : Form {
  [StructLayout(LayoutKind.Sequential)] struct BoundsRect { public int Left,Top,Right,Bottom; }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr w,out BoundsRect r);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder title,int size);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out int pid);
  readonly Timer frame=new Timer();
  readonly Stopwatch clock=new Stopwatch();
  Point from,to;
  bool positioned,pinned;
  double duration=440;
  readonly Stopwatch searchClock=new Stopwatch();
  public int SettleTime {get{return (int)duration+70;}}
  public void Release(){pinned=false;clock.Restart();from=to=Location;duration=1;frame.Start();}
  void Travel(IntPtr h,Point point,bool hold){
    tracked=h;to=point;searching=false;pinned=hold;
    var area=Screen.FromHandle(h).WorkingArea;
    from=positioned&&area.Contains(Location)?Location:new Point(area.Left+area.Width/2,area.Top+116);
    double distance=Math.Sqrt(Math.Pow(from.X-to.X,2)+Math.Pow(from.Y-to.Y,2));
    duration=Math.Max(280,Math.Min(590,260+distance*0.32));
    Location=from;positioned=true;clock.Restart();
    if(!Visible){Opacity=0.02;Show();}
    frame.Start();
  }
  string target;
  IntPtr owner,tracked;
  bool searching;
  protected override bool ShowWithoutActivation{get{return true;}}
  protected override CreateParams CreateParams{
    get{
      var cp=base.CreateParams;
      cp.ExStyle|=0x08000000|0x00080000|0x00000020|0x00000080;
      return cp;
    }
  }
  public MinnalPointer(){
    FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;
    ShowInTaskbar=false;TopMost=true;DoubleBuffered=true;
    BackColor=TransparencyKey=Color.FromArgb(28,31,36);Size=new Size(96,53);
    frame.Interval=15;frame.Tick+=delegate{Step();};
  }
  protected override void OnPaint(PaintEventArgs e){
    var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
    Point[] arrow={new Point(3,3),new Point(6,33),new Point(13,26),new Point(19,38),new Point(25,35),new Point(19,23),new Point(30,22)};
    g.FillPolygon(Brushes.Black,arrow);
    using(var pen=new Pen(Color.White,2)){pen.LineJoin=LineJoin.Round;g.DrawPolygon(pen,arrow);}
    using(var badge=new GraphicsPath()){badge.AddArc(28,28,22,22,90,180);badge.AddArc(68,28,22,22,270,180);badge.CloseFigure();g.FillPath(Brushes.Black,badge);}
    using(var b=new SolidBrush(Color.FromArgb(187,250,118)))g.DrawString("Minnal",SystemFonts.MessageBoxFont,b,37,31);
  }
  public void Cancel(){frame.Stop();Hide();clock.Reset();searching=false;pinned=false;}
  public void PointAt(IntPtr h,Point point){
    Travel(h,point,true);
  }
  public void Follow(string name,IntPtr main){
    target=name;owner=main;searching=true;pinned=false;searchClock.Restart();frame.Start();
  }
  bool Match(IntPtr h){
    if(h==IntPtr.Zero||h==owner)return false;
    int pid;GetWindowThreadProcessId(h,out pid);
    try{
      using(var process=Process.GetProcessById(pid)){
        string exe=process.ProcessName.ToLowerInvariant();
        if(target=="notepad")return exe=="notepad";
        if(target=="calculator")return exe=="calculatorapp"||exe=="calculator"||exe=="calc";
        if(target=="downloads")return exe=="explorer";
        if(exe!="chrome")return false;
        var title=new StringBuilder(512);GetWindowText(h,title,512);
        return target=="chrome"||title.ToString().ToLowerInvariant().Contains(target);
      }
    }catch{return false;}
  }
  public static double Ease(double t){
    t=Math.Max(0,Math.Min(1,t));return t*t*t*(10+t*(-15+6*t));
  }
  void Step(){
    IntPtr h=GetForegroundWindow();
    if(searching){
      if(searchClock.ElapsedMilliseconds>5000){Cancel();return;}
      if(!Match(h))return;
      BoundsRect r;if(!GetWindowRect(h,out r))return;
      var area=Screen.FromHandle(h).WorkingArea;
      var bounds=Rectangle.Intersect(area,Rectangle.FromLTRB(r.Left,r.Top,r.Right,r.Bottom));
      if(bounds.Width<130||bounds.Height<85)return;
      Travel(h,new Point(bounds.Left+Math.Min(bounds.Width/3,270),bounds.Top+Math.Min(126,bounds.Height/3)),false);
    }
    double ms=clock.Elapsed.TotalMilliseconds;
    if(!pinned&&(tracked!=h||ms>duration+1500)){Cancel();return;}
    double t=Ease(ms/duration);
    if(ms<120)Opacity=Math.Max(Opacity,Ease(ms/120));
    else if(!pinned&&ms>duration+1100)Opacity=1-Ease((ms-duration-1100)/400);
    else if(Opacity<1)Opacity=1;
    if(pinned&&t>=1)frame.Stop();
    Location=new Point((int)Math.Round(from.X+(to.X-from.X)*t),(int)Math.Round(from.Y+(to.Y-from.Y)*t));
  }
  protected override void Dispose(bool disposing){if(disposing)frame.Dispose();base.Dispose(disposing);}
}
