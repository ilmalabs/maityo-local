using System;
using System.Drawing;
using System.Threading;
using System.Windows.Forms;
internal static class Fixture {
    [STAThread]
    static void Main(string[] args) {
        using (var form=new Form{Text=args[0],Width=460,Height=320,StartPosition=FormStartPosition.Manual,Location=new Point(30,120)}){
            var bold=new CheckBox{Text="Bold",Top=85,Left=30,Width=180};
            var field=new TextBox{Text="A very bright morning.",AccessibleName="Headline",Left=30,Top=126,Width=300};
            var secure=new TextBox{AccessibleName="Password",UseSystemPasswordChar=true,Top=220,Left=30,Width=250};
            form.Controls.AddRange(new Control[]{
                new Label{Text="Market Report",Font=new Font("Segoe UI",19),Left=30,Top=18,Width=320,Height=60},
                bold,field,new Button{Text="Send",Left=30,Top=166,Width=120}
            });
            form.Shown+=(s,e)=>{
                Console.WriteLine("ready");
                new Thread(()=>{
                    string msg;
                    while((msg=Console.ReadLine())!=null){
                        var command=msg;
                        if(command=="quit")break;
                        form.Invoke(new Action(()=>{
                            switch(command){
                              case "checked": Console.WriteLine(bold.Checked?"true":"false");return;
                              case "swap": bold.Checked=false;break;
                              case "secure": form.Controls.Add(secure);break;
                              case "select": field.SelectAll();break;
                              case "text": Console.WriteLine(field.Text);return;
                            }
                            Console.WriteLine("ok");
                        }));
                    }
                    form.BeginInvoke(new Action(()=>form.Close()));
                }){IsBackground=true}.Start();
            };
            Application.Run(form);
        }
    }
}
