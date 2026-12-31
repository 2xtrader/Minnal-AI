using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Text;
using System.Windows.Forms;

partial class Minnal {
  readonly TextBox command=new TextBox();
  readonly ToolTip hints=new ToolTip();
  static readonly Color Paper=Color.FromArgb(249,249,249);
  static readonly Color Ink=Color.FromArgb(55,57,60);
  static readonly Color Blue=Color.FromArgb(34,105,166);
  protected override CreateParams CreateParams {
    get{var c=base.CreateParams;c.ClassStyle|=0x20000;return c;}
  }
  static GraphicsPath Pill(int x,int y,int w,int h){
    var p=new GraphicsPath();
    p.AddArc(x,y,h,h,90,180);
    p.AddArc(x+w-h,y,h,h,270,180);
    p.CloseFigure();return p;
  }
  protected override void OnPaint(PaintEventArgs e){
    base.OnPaint(e);
    var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
    using(var outline=new Pen(Color.FromArgb(219,221,224)))
    using(var top=Pill(0,0,239,35))
    using(var bottom=Pill(15,42,209,27)){
      g.DrawPath(outline,top);g.DrawPath(outline,bottom);
    }
    using(var pen=new Pen(Color.FromArgb(110,113,116),1.15f)){
      g.DrawArc(pen,23,51,11,11,180,180);
      g.DrawLine(pen,23,56,23,59);g.DrawLine(pen,34,56,34,59);
      g.DrawLine(pen,29,59,33,59);g.DrawEllipse(pen,27,58,2,2);
    }
  }
  void DrawAction(object sender,PaintEventArgs e){
    var b=(Button)sender;
    e.Graphics.Clear(Paper);
    e.Graphics.SmoothingMode=SmoothingMode.AntiAlias;
    using(var pill=Pill(0,0,b.Width-1,b.Height-1))
    using(var fill=new SolidBrush(b.ClientRectangle.Contains(b.PointToClient(Cursor.Position))?Color.FromArgb(24,86,143):Blue)){
      e.Graphics.FillPath(fill,pill);
    }
    TextRenderer.DrawText(e.Graphics,b.Text,b.Font,b.ClientRectangle,Color.White,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.NoPadding);
  }
  void SetupButton(Button b,string caption,int x,int y,int w,int h,Action action){
    b.Text=caption;b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;
    b.SetBounds(x,y,w,h);b.BackColor=Blue;b.ForeColor=Color.White;
    b.Font=new Font("Segoe UI",8,FontStyle.Bold);b.Cursor=Cursors.Hand;
    b.UseVisualStyleBackColor=false;b.Click+=delegate{action();};
    using(var shape=Pill(0,0,w,h))b.Region=new Region(shape);
    if(b!=mic)b.Paint+=DrawAction;
    Controls.Add(b);
  }
  void UpdateBar(){
    bool listening=state.Text=="Listening...";
    bool showState=confirming||busy||command.TextLength==0;
    if(confirming)state.Text="Click "+label+"?";
    else if(!busy)state.Text="Control computer";
    state.Width=confirming?151:188;
    state.Visible=showState;
    command.Visible=!showState;
    if(showState)state.BringToFront();
    command.ReadOnly=busy||confirming;
    mic.Visible=!busy||listening||confirming;
    mic.SetBounds(confirming?172:207,5,confirming?63:26,26);
    using(var shape=Pill(0,0,mic.Width,26))mic.Region=new Region(shape);
    mic.BackColor=confirming?Blue:Paper;
    mic.Text=confirming?"Confirm":"";
    mic.AccessibleName=confirming?"Confirm":listening?"Finish speaking":"Microphone";
    hints.SetToolTip(mic,mic.AccessibleName);
    stop.Visible=busy||confirming;
    expand.Visible=!stop.Visible;
    hints.SetToolTip(quota,quota.Text);
    hints.SetToolTip(state,state.Text);
    mic.Invalidate();
  }
  void BuildBar(){
    AutoScaleMode=AutoScaleMode.None;
    DoubleBuffered=true;ClientSize=new Size(240,70);BackColor=Paper;
    Font=new Font("Segoe UI",9.5f);
    using(var top=Pill(0,0,240,36))
    using(var bottom=Pill(15,42,210,28)){
      var clip=new Region(top);clip.Union(bottom);Region=clip;
    }
    command.BorderStyle=BorderStyle.None;command.BackColor=Paper;command.ForeColor=Ink;
    command.SetBounds(15,9,188,19);command.MaxLength=1000;command.AccessibleName="Control computer";
    command.TabIndex=0;Controls.Add(command);
    state.SetBounds(15,6,188,24);state.ForeColor=Color.FromArgb(87,87,87);
    state.TextAlign=ContentAlignment.MiddleLeft;state.Cursor=Cursors.IBeam;
    state.AutoEllipsis=true;state.UseMnemonic=false;Controls.Add(state);
    state.BackColor=Paper;
    state.Click+=delegate{if(!busy){state.Hide();command.Visible=true;command.Focus();}};
    command.TextChanged+=delegate{if(!busy&&command.TextLength>0)state.Hide();};
    command.LostFocus+=delegate{if(!closing&&!busy&&command.TextLength==0){state.Visible=true;state.BringToFront();}};
    command.KeyDown+=delegate(object sender,KeyEventArgs e){
      if(e.KeyCode==Keys.Escape){e.SuppressKeyPress=true;command.Clear();Finish("cancel");Send("stop");}
      if(e.KeyCode!=Keys.Enter)return;
      e.SuppressKeyPress=true;
      string value=command.Text.Trim();
      if(busy||value.Length==0)return;
      Send("type|"+Convert.ToBase64String(Encoding.UTF8.GetBytes(value)));
      command.Clear();
    };
    quota.SetBounds(39,44,118,23);quota.Font=new Font("Segoe UI",8.25f);
    quota.ForeColor=Ink;quota.AutoEllipsis=true;quota.UseMnemonic=false;
    quota.TextAlign=ContentAlignment.MiddleLeft;quota.Text="Local";Controls.Add(quota);
    SetupButton(mic,"",207,5,26,26,delegate{if(confirming)ConfirmControl();else if(actionId==null)Send("mic");});
    mic.FlatAppearance.MouseOverBackColor=Color.FromArgb(231,235,239);
    mic.Paint+=delegate(object sender,PaintEventArgs e){
      if(confirming)return;
      var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
      using(var pen=new Pen(busy?Blue:Ink,1.25f))
      {
        g.DrawArc(pen,10,5,6,6,180,180);g.DrawArc(pen,10,9,6,6,0,180);
        g.DrawLine(pen,10,8,10,12);g.DrawLine(pen,16,8,16,12);
        g.DrawArc(pen,7,6,12,12,0,180);
        g.DrawLine(pen,13,18,13,21);g.DrawLine(pen,10,21,16,21);
      }
    };
    SetupButton(stop,"Stop",159,46,60,20,delegate{Finish("cancel");Send("stop");});
    SetupButton(expand,"Open",159,46,60,20,RestoreMain);
    hints.SetToolTip(expand,"Open Minnal AI");
    hints.SetToolTip(stop,"Stop (Esc)");
    ActiveControl=expand;
    Shown+=delegate{UpdateBar();};
    UpdateBar();
  }
}
