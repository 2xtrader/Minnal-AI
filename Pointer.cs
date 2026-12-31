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
    BackColor=TransparencyKey=Color.Magenta;Size=new Size(96,53);
    frame.Interval=15;frame.Tick+=delegate{Step();};
  }
  protected override void OnPaint(PaintEventArgs e){
    var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
    Point[] arrow={new Point(3,3),new Point(6,33),new Point(13,26),new Point(19,38),new Point(25,35),new Point(19,23),new Point(30,22)};
    g.FillPolygon(Brushes.Black,arrow);
    using(var pen=new Pen(Color.White,2)){pen.LineJoin=LineJoin.Round;g.DrawPolygon(pen,arrow);}
    g.FillRectangle(Brushes.Black,29,28,59,21);
    using(var b=new SolidBrush(Color.FromArgb(187,250,118)))g.DrawString("Minnal",SystemFonts.MessageBoxFont,b,32,30);
  }
  public void Cancel(){frame.Stop();Hide();clock.Reset();}
  public void PointAt(IntPtr h,Point point){
    Cancel();tracked=h;to=point;
    var area=Screen.FromHandle(h).WorkingArea;
    from=new Point(area.Left+area.Width/2,area.Top+65);
    Location=from;searching=false;clock.Restart();Show();frame.Start();
  }
  public void Follow(string name,IntPtr main){
    Cancel();target=name;owner=main;searching=true;clock.Restart();frame.Start();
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
      if(clock.ElapsedMilliseconds>3500){Cancel();return;}
      if(!Match(h))return;
      BoundsRect r;if(!GetWindowRect(h,out r))return;
      var area=Screen.FromHandle(h).WorkingArea;
      var bounds=Rectangle.Intersect(area,Rectangle.FromLTRB(r.Left,r.Top,r.Right,r.Bottom));
      if(bounds.Width<130||bounds.Height<85)return;
      tracked=h;
      from=new Point(area.Left+area.Width/2,area.Top+65);
      to=new Point(bounds.Left+Math.Min(bounds.Width/3,270),bounds.Top+Math.Min(126,bounds.Height/3));
      Location=from;searching=false;clock.Restart();Show();
    }
    if(tracked!=h||clock.ElapsedMilliseconds>900){Cancel();return;}
    double t=Ease(clock.Elapsed.TotalMilliseconds/310.0);
    Location=new Point((int)Math.Round(from.X+(to.X-from.X)*t),(int)Math.Round(from.Y+(to.Y-from.Y)*t));
  }
  protected override void Dispose(bool disposing){if(disposing)frame.Dispose();base.Dispose(disposing);}
}
