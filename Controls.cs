using System;
using System.Drawing;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Automation;
using System.Runtime.InteropServices;

partial class Minnal {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out int pid);
  IntPtr previous, targetWindow;
  string actionId, label;
  AutomationElement element;
  bool confirming;
  void Track(){
    IntPtr h=GetForegroundWindow();
    if(h==IntPtr.Zero||h==window||h==Handle)return;
    int pid;GetWindowThreadProcessId(h,out pid);
    if(pid!=System.Diagnostics.Process.GetCurrentProcess().Id)previous=h;
    if(actionId!=null&&targetWindow!=IntPtr.Zero&&targetWindow!=h)Finish("changed");
  }
  void Finish(string code){
    if(actionId==null)return;
    Send("result|"+actionId+"|"+code);
    actionId=null;element=null;confirming=false;UpdateBar();
    if(code=="done")pointer.Release();else pointer.Cancel();
  }
  static bool Valid(AutomationElement item,string name){
    var info=item.Current;
    return info.IsEnabled&&!info.IsOffscreen&&!info.IsPassword&&
      String.Equals(info.Name,name,StringComparison.OrdinalIgnoreCase)&&
      !info.BoundingRectangle.IsEmpty&&info.BoundingRectangle.Width>1&&info.BoundingRectangle.Height>1;
  }
  static AutomationElement Locate(IntPtr h,string name){
    var root=AutomationElement.FromHandle(h);
    var filter=new AndCondition(
      new PropertyCondition(AutomationElement.NameProperty,name,PropertyConditionFlags.IgnoreCase),
      new OrCondition(new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button),
                      new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Hyperlink)));
    var list=root.FindAll(TreeScope.Descendants,filter);
    AutomationElement result=null;
    foreach(AutomationElement item in list){
      object pattern;
      if(!Valid(item,name)||!item.TryGetCurrentPattern(InvokePattern.Pattern,out pattern))continue;
      if(result!=null)return null;
      result=item;
    }
    return result;
  }
  static void TestControl(){
    using(var form=new System.Windows.Forms.Form()){
      var btn=new System.Windows.Forms.Button();
      btn.Text="Test Minnal";btn.Width=140;
      form.Controls.Add(btn);
      bool clicked=false;
      btn.Click+=delegate{clicked=true;};
      form.Shown+=async delegate{
        try{
          var h=form.Handle;ShowWindow(h,5);await Task.Delay(350);
          await Task.Run(()=>{
            var found=Locate(h,"Test Minnal");
            if(found==null){
              var children=AutomationElement.FromHandle(h).FindAll(TreeScope.Descendants,Condition.TrueCondition);
              foreach(AutomationElement child in children){
                if(child.Current.Name=="Test Minnal"){
                  if(child.Current.IsOffscreen)Environment.Exit(8);
                  if(!Valid(child,"Test Minnal"))Environment.Exit(9);
                  Environment.Exit(10);
                }
              }
              Environment.Exit(5);
            }
            ((InvokePattern)found.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
          });
          await Task.Delay(150);
          Environment.Exit(clicked?0:6);
        }catch{Environment.Exit(7);}
      };
      System.Windows.Forms.Application.Run(form);
    }
  }
  async void FindControl(string line){
    Finish("cancel");
    var parts=line.Split('|');if(parts.Length!=3)return;
    string id=actionId=parts[1];
    IntPtr h=targetWindow=previous;
    try{
      string name=label=Encoding.UTF8.GetString(Convert.FromBase64String(parts[2]));
      if(!IsWindow(h)||IsIconic(h)||!IsIconic(window)){Finish("focus");return;}
      SetForegroundWindow(h);
      var found=await Task.Run(()=>Locate(h,name));
      if(actionId!=id||closing)return;
      if(found==null||GetForegroundWindow()!=h){Finish("missing");return;}
      var rect=found.Current.BoundingRectangle;
      element=found;
      pointer.PointAt(h,new Point((int)(rect.X+rect.Width/2),(int)(rect.Y+rect.Height/2)));
      state.Text="Click "+name+"?";
      var title=new StringBuilder(128);GetWindowText(h,title,128);
      quota.Text=title.ToString();confirming=true;UpdateBar();
    }catch{if(actionId==id)Finish("missing");}
  }
  async void ConfirmControl(){
    if(!confirming||actionId==null)return;
    string id=actionId,name=label;
    IntPtr h=targetWindow;
    var item=element;
    confirming=false;UpdateBar();
    SetForegroundWindow(h);
    try{
      var rect=item.Current.BoundingRectangle;
      pointer.PointAt(h,new Point((int)(rect.X+rect.Width/2),(int)(rect.Y+rect.Height/2)));
      await Task.Delay(pointer.SettleTime);
      if(id!=actionId||closing)return;
      bool ok=await Task.Run(()=>{
        var current=Locate(h,name);
        if(current==null||!Automation.Compare(current,item)||!Valid(item,name)||item.Current.BoundingRectangle!=rect)return false;
        var invoke=(InvokePattern)item.GetCurrentPattern(InvokePattern.Pattern);
        if(actionId!=id||GetForegroundWindow()!=h||closing)return false;
        invoke.Invoke();
        return true;
      });
      if(id==actionId)Finish(ok?"done":"changed");
    }catch{if(id==actionId)Finish("changed");}
  }
  static bool ChatPage(AutomationElement root){
    var bar=root.FindFirst(TreeScope.Descendants,new AndCondition(
      new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Edit),
      new PropertyCondition(AutomationElement.AutomationIdProperty,"view_1012")));
    if(bar==null)bar=root.FindFirst(TreeScope.Descendants,new AndCondition(
      new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Edit),
      new PropertyCondition(AutomationElement.NameProperty,"Address and search bar")));
    if(bar==null)return false;
    string url=((ValuePattern)bar.GetCurrentPattern(ValuePattern.Pattern)).Current.Value;
    Uri uri;
    if(!Uri.TryCreate(url.StartsWith("https://")?url:"https://"+url,UriKind.Absolute,out uri))return false;
    return uri.Host=="chatgpt.com"&&uri.IsDefaultPort&&uri.UserInfo.Length==0;
  }
  static AutomationElement ChatButton(IntPtr h){
    int pid;GetWindowThreadProcessId(h,out pid);
    using(var proc=System.Diagnostics.Process.GetProcessById(pid)){
      if(!String.Equals(proc.ProcessName,"chrome",StringComparison.OrdinalIgnoreCase))return null;
    }
    var root=AutomationElement.FromHandle(h);
    if(!ChatPage(root))return null;
    var doc=root.FindFirst(TreeScope.Descendants,new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Document));
    if(doc==null)return null;
    var list=doc.FindAll(TreeScope.Descendants,new OrCondition(
      new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button),
      new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Hyperlink)));
    AutomationElement found=null;
    foreach(AutomationElement item in list){
      string name=item.Current.Name;
      if(name==null||!System.Text.RegularExpressions.Regex.IsMatch(name,@"^(New chat|പുതിയ ചാറ്റ്)(\s+Ctrl\s*\+?\s*Shift\s*\+?\s*O)?$",System.Text.RegularExpressions.RegexOptions.IgnoreCase))continue;
      object pattern;
      if(!Valid(item,name)||!item.TryGetCurrentPattern(InvokePattern.Pattern,out pattern))continue;
      if(found!=null)return null;
      found=item;
    }
    return found;
  }
  async void NewChat(string id){
    Finish("cancel");actionId=id;targetWindow=IntPtr.Zero;
    if(!IsIconic(window))ShowWindow(window,6);
    var clock=System.Diagnostics.Stopwatch.StartNew();
    while(clock.ElapsedMilliseconds<12000&&id==actionId&&!closing){
      await Task.Delay(200);
      if(id!=actionId||closing)return;
      IntPtr h=GetForegroundWindow();
      if(h==window||h==IntPtr.Zero||h==Handle)continue;
      try{
        var found=await Task.Run(()=>ChatButton(h));
        if(id!=actionId||closing)return;
        if(found==null||GetForegroundWindow()!=h)continue;
        targetWindow=h;
        var rect=found.Current.BoundingRectangle;
        pointer.PointAt(h,new Point((int)(rect.X+rect.Width/2),(int)(rect.Y+rect.Height/2)));
        await Task.Delay(pointer.SettleTime);
        if(id!=actionId||closing)return;
        bool ok=await Task.Run(()=>{
          var same=ChatButton(h);
          if(same==null||!Automation.Compare(found,same)||same.Current.BoundingRectangle!=rect)return false;
          var invoke=(InvokePattern)same.GetCurrentPattern(InvokePattern.Pattern);
          if(id!=actionId||closing||GetForegroundWindow()!=h)return false;
          invoke.Invoke();return true;
        });
        if(id==actionId)Finish(ok?"done":"changed");
        return;
      }catch{if(targetWindow!=IntPtr.Zero)break;}
    }
    if(id==actionId)Finish("missing");
  }
}
