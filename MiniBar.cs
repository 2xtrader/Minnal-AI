using System;
using System.Drawing;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Media.Imaging;
using System.Windows.Forms.Integration;
using System.IO;
using Point=System.Drawing.Point;
using Screen=System.Windows.Forms.Screen;
using Button=System.Windows.Controls.Button;

partial class Minnal {
  readonly Window fly=new Window();
  TextBox command;
  TextBlock state,quota;
  Button mic,stop,expand;
  System.Windows.Shapes.Path glyph;
  const string layout=@"<Grid xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation' xmlns:x='http://schemas.microsoft.com/winfx/2006/xaml' TextElement.FontFamily='Segoe UI' TextElement.Foreground='#F2F6FA' UseLayoutRounding='True' SnapsToDevicePixels='True' TextOptions.TextFormattingMode='Ideal' TextOptions.TextRenderingMode='Grayscale'>
  <Grid.Resources>
    <Style TargetType='Button'>
      <Setter Property='Foreground' Value='#14210D'/><Setter Property='Background' Value='#BBFA76'/>
      <Setter Property='Cursor' Value='Hand'/><Setter Property='FontWeight' Value='SemiBold'/>
      <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
      <Border x:Name='face' Background='{TemplateBinding Background}' CornerRadius='22'>
        <ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/>
      </Border>
      <ControlTemplate.Triggers>
        <Trigger Property='IsMouseOver' Value='True'><Setter TargetName='face' Property='Background' Value='#D2FF9E'/></Trigger>
        <Trigger Property='IsPressed' Value='True'><Setter TargetName='face' Property='Background' Value='#93DC48'/></Trigger>
      </ControlTemplate.Triggers>
      </ControlTemplate></Setter.Value></Setter>
    </Style>
    <Style TargetType='Border' x:Key='shell'>
      <Setter Property='Background' Value='#191E24'/><Setter Property='CornerRadius' Value='32'/>
      <Setter Property='BorderThickness' Value='1'/><Setter Property='BorderBrush' Value='#414D55'/>
    </Style>
  </Grid.Resources>
  <!-- Render shadows separately so the text and glyphs stay on the native pixel grid. -->
  <Border CornerRadius='32' Background='Black' VerticalAlignment='Top' Margin='13,11,13,0' Height='56' Opacity='0.25'><Border.Effect><BlurEffect Radius='10'/></Border.Effect></Border>
  <Border CornerRadius='25' Background='Black' VerticalAlignment='Top' Margin='35,77,35,0' Height='42' Opacity='0.22'><Border.Effect><BlurEffect Radius='9'/></Border.Effect></Border>
  <Border Style='{StaticResource shell}' VerticalAlignment='Top' Margin='12,9,12,0' Height='56'>
    <Grid>
      <Path Fill='#BBFA76' HorizontalAlignment='Left' VerticalAlignment='Center' Margin='18,0,0,0' Data='M 9,0 L 0,14 L 7,14 L 4,25 L 18,9 L 10,9 L 15,0 Z'/>
      <TextBlock Name='status' Margin='47,0,55,0' VerticalAlignment='Center' FontSize='17' FontWeight='Medium' TextTrimming='CharacterEllipsis'/>
      <TextBox Name='command' Margin='46,0,60,0' VerticalAlignment='Center' Foreground='White' CaretBrush='#BBFA76' Background='Transparent' BorderThickness='0' MaxLength='1000' FontSize='17' FontWeight='Medium' AutomationProperties.Name='Control computer'/>
      <Button Name='mic' Width='42' Height='42' HorizontalAlignment='Right' Margin='0,0,6,0' AutomationProperties.Name='Microphone'>
        <Path Name='glyph' Stroke='#14210D' StrokeThickness='2' StrokeLineJoin='Round' StrokeStartLineCap='Round' StrokeEndLineCap='Round' Data='M 4,4 A 4,4 0 1 1 12,4 L 12,10 A 4,4 0 1 1 4,10 Z M 0,10 A 8,8 0 0 0 16,10 M 8,18 L 8,22 M 5,22 L 11,22'/>
      </Button>
    </Grid>
  </Border>
  <Border Style='{StaticResource shell}' VerticalAlignment='Top' Margin='34,74,34,0' Height='42'>
    <Grid>
      <Ellipse Width='8' Height='8' Fill='#BBFA76' HorizontalAlignment='Left' Margin='16,0,0,0'/>
      <TextBlock Name='usage' FontSize='14' FontWeight='SemiBold' Foreground='#DFE8EF' Margin='33,0,87,0' VerticalAlignment='Center' TextTrimming='CharacterEllipsis'/>
      <Button Name='expand' Content='Open' FontSize='14' FontWeight='SemiBold' Width='76' Height='32' HorizontalAlignment='Right' Margin='0,0,5,0'/>
      <Button Name='stop' Content='Stop' FontSize='14' FontWeight='SemiBold' Width='76' Height='32' HorizontalAlignment='Right' Margin='0,0,5,0'/>
    </Grid>
  </Border>
</Grid>";
  void BuildBar(){
    fly.Title="Minnal controls";fly.WindowStyle=WindowStyle.None;
    fly.AllowsTransparency=true;fly.Background=System.Windows.Media.Brushes.Transparent;
    fly.Topmost=true;fly.ShowInTaskbar=false;fly.ShowActivated=false;
    fly.ResizeMode=ResizeMode.NoResize;fly.Width=388;fly.Height=132;
    var grid=(Grid)XamlReader.Parse(layout);
    fly.Content=grid;
    command=(TextBox)grid.FindName("command");state=(TextBlock)grid.FindName("status");
    quota=(TextBlock)grid.FindName("usage");mic=(Button)grid.FindName("mic");
    glyph=(System.Windows.Shapes.Path)grid.FindName("glyph");
    stop=(Button)grid.FindName("stop");expand=(Button)grid.FindName("expand");
    quota.Text="Local";state.Text="Control computer";
    command.TextChanged+=delegate{UpdateBar();};
    command.PreviewKeyDown+=(sender,e)=>{
      if(e.Key==System.Windows.Input.Key.Escape){command.Clear();Finish("cancel");Send("stop");e.Handled=true;}
      if(e.Key!=System.Windows.Input.Key.Enter||busy)return;
      e.Handled=true;string text=command.Text.Trim();if(text.Length==0)return;
      Send("type|"+Convert.ToBase64String(Encoding.UTF8.GetBytes(text)));command.Clear();
    };
    stop.Click+=delegate{Finish("cancel");Send("stop");};
    expand.Click+=delegate{RestoreMain();};
    mic.Click+=delegate{if(confirming)ConfirmControl();else if(actionId==null)Send("mic");};
    fly.Closing+=(sender,e)=>{if(!closing){e.Cancel=true;RestoreMain();}};
    ElementHost.EnableModelessKeyboardInterop(fly);
    UpdateBar();
  }
  void UpdateBar(){
    if(confirming)state.Text="Click "+label+"?";
    else if(!busy)state.Text="Control computer";
    bool action=busy||confirming;
    command.Visibility=action?Visibility.Collapsed:Visibility.Visible;
    state.Visibility=action||command.Text.Length==0?Visibility.Visible:Visibility.Collapsed;
    state.Margin=new Thickness(47,0,confirming?98:60,0);
    stop.Visibility=action?Visibility.Visible:Visibility.Collapsed;
    expand.Visibility=action?Visibility.Collapsed:Visibility.Visible;
    bool listening=state.Text=="Listening...";
    mic.Visibility=!busy||listening||confirming?Visibility.Visible:Visibility.Collapsed;
    mic.Width=confirming?86:42;
    mic.Content=confirming?(object)"Confirm":glyph;
    mic.ToolTip=confirming?"Confirm":listening?"Finish speaking":"Speak";
    System.Windows.Automation.AutomationProperties.SetName(mic,(string)mic.ToolTip);
    quota.ToolTip=quota.Text;state.ToolTip=state.Text;
  }
  void PlaceBar(){
    var area=Screen.FromHandle(window).WorkingArea;
    var dpi=VisualTreeHelper.GetDpi(fly);
    fly.Left=Math.Round((area.Left+area.Width/2.0)/dpi.DpiScaleX-fly.Width/2);
    fly.Top=area.Top/dpi.DpiScaleY+6;
    if(!fly.IsVisible)fly.Show();
  }
  void Preview(string path){
    fly.UpdateLayout();
    var image=new RenderTargetBitmap((int)fly.Width*2,(int)fly.Height*2,192,192,PixelFormats.Pbgra32);
    image.Render((Grid)fly.Content);
    var enc=new PngBitmapEncoder();enc.Frames.Add(BitmapFrame.Create(image));
    using(var stream=File.Create(path))enc.Save(stream);
  }
}
