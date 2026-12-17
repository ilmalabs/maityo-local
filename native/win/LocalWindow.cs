using System;
using System.Text;
using System.Linq;
using System.IO;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Automation;
using Dict = System.Collections.Generic.Dictionary<string,object>;

// Windows UI Automation only. Standard desktop integrity; no input injection or admin service.
static class LocalWindow {
    delegate bool Callback(IntPtr hwnd, IntPtr param);
    [DllImport("user32.dll")] static extern bool EnumWindows(Callback cb, IntPtr param);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out int pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int size);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [StructLayout(LayoutKind.Sequential)] struct LastInput { public uint cbSize; public uint dwTime; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LastInput li);
    static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
    static readonly string[] Exclusions={"password","credential","pinentry","keepass","dashlane","bitwarden","lastpass","wallet","terminal","powershell","cmd","conhost","regedit","taskmgr","windowssecurity","logonui","sign in","log in","systemsettings","keychain","authenticator","maityo local","maityo-local","payment","bank","secret","token","one time","one-time","card number","passcode","security code","verification code"};
    static readonly HashSet<string> Reversible = new HashSet<string>("bold|italic|underline|zoom in|zoom out|show sidebar|hide sidebar|next page|previous page|blue button|expand|collapse|show details|hide details|show ruler|hide ruler|wrap text|word wrap|reading mode|list view|grid view|icon view|fit to width|fit to page|next slide|previous slide|align left|align right|center align|back to top|select all|next tab|previous tab|back|forward".Split('|'));
    static bool Block(string name) => Exclusions.Any(name.ToLowerInvariant().Contains);
    static string Get(Dict d, string k) => d.TryGetValue(k,out object v) ? v as string : null;
    static string Title(IntPtr w) {
        var b=new StringBuilder(512);
        GetWindowText(w,b,b.Capacity);
        return b.ToString();
    }
    static Dict Box(Rect r) => new Dict{{"x",r.Left},{"y",r.Top},{"width",r.Width},{"height",r.Height}};
    static string Limit(string s) => s.Substring(0,Math.Min(140,s.Length));
    static Exception Stale()=>new InvalidOperationException("stale");
    sealed class Window {
        public IntPtr Handle;
        public string Ref=Guid.NewGuid().ToString("N"), Name;
        public long Started;
        public int Pid;
        public string Check() {
            GetWindowThreadProcessId(Handle,out int p);
            if(p!=Pid || !IsWindowVisible(Handle)||IsIconic(Handle)) throw Stale();
            using (var proc=Process.GetProcessById(p)){
                if(proc.StartTime.Ticks!=Started || proc.ProcessName!=Name) throw Stale();
            }
            string name=Title(Handle);
            if(name.Length==0 || Block(Name+" "+name)) throw Stale();
            return Name+" · "+Limit(name);
        }
    }
    static Dictionary<string,Window> options=new Dictionary<string,Window>();
    static Window target;
    static Snapshot last;
    static Dict ListWindows(int onlyPid) {
        options.Clear();
        var items=new List<Dict>();
        EnumWindows((w,param)=>{
            try {
                GetWindowThreadProcessId(w,out int pid);
                if(onlyPid>0 && pid!=onlyPid) return true;
                if(!IsWindowVisible(w)||IsIconic(w)||Title(w).Length==0) return true;
                using(var p=Process.GetProcessById(pid)) {
                    if(p.Id==Process.GetCurrentProcess().Id) return true;
                    var win=new Window{Pid=p.Id,Handle=w,Started=p.StartTime.Ticks,Name=p.ProcessName};
                    var title=win.Check();
                    options.Add(win.Ref,win);
                    items.Add(new Dict{{"ref",win.Ref},{"title",title}});
                }
            }catch{ /* inaccessible windows are not candidates */ }
            return true;
        },IntPtr.Zero);
        return new Dict{{"windows",items}};
    }

    sealed class Snapshot {
        public List<Dict> Items=new List<Dict>();
        public Dictionary<string,AutomationElement> Elements=new Dictionary<string,AutomationElement>();
        public string Revision;
        public Dict Result;
        public bool Protected;
        int visited;
        Rect bounds;
        Stopwatch clock=Stopwatch.StartNew();
        static TreeWalker tree=TreeWalker.ControlViewWalker;
        public Snapshot(Window w) {
            var title=w.Check();
            var root=AutomationElement.FromHandle(w.Handle);
            if(root.Current.ProcessId!=w.Pid || !root.Current.IsEnabled) throw Stale();
            bounds=root.Current.BoundingRectangle;
            if(bounds.IsEmpty||bounds.Width<2||bounds.Height<2) throw Stale();
            Visit(root,0);
            Result=new Dict{{"key",w.Ref},{"pid",w.Pid},{"title",title},{"bounds",Box(bounds)},{"protected",Protected},{"items",Items}};
            using(var sha=SHA256.Create())
                Revision=Convert.ToBase64String(sha.ComputeHash(Encoding.UTF8.GetBytes(Json.Serialize(Result))));
            Result["revision"]=Revision;
            Result["active"]=GetForegroundWindow()==w.Handle;
            var li=new LastInput{cbSize=8};
            Result["idleMs"]=GetLastInputInfo(ref li)?unchecked((uint)Environment.TickCount-li.dwTime):0;
        }
        void Visit(AutomationElement node,int depth) {
            if(visited++>450||depth>28||Items.Count>=90||clock.ElapsedMilliseconds>1800) return;
            var c=node.Current;
            if(c.IsPassword || (depth>0 && c.ControlType==ControlType.Window)){Protected=true;return;}
            var type=c.ControlType;
            bool button=type==ControlType.Button||type==ControlType.CheckBox||type==ControlType.RadioButton;
            bool field=type==ControlType.Edit||type==ControlType.Document;
            bool scroll=node.TryGetCurrentPattern(ScrollPattern.Pattern,out object sp)&&((ScrollPattern)sp).Current.VerticallyScrollable;
            if(!c.IsOffscreen && (field||button||scroll||type==ControlType.Text||type==ControlType.Hyperlink)){
                var rect=Rect.Intersect(bounds,c.BoundingRectangle);
                if(!rect.IsEmpty && rect.Width>0 && rect.Height>0) {
                    var name=Limit(c.Name??"");
                    if(Block(name)){Protected=true;return;}
                    string id=string.Join(".",node.GetRuntimeId());
                    if(Elements.ContainsKey(id)) return;
                    var value=new Dict{{"id",id},{"role",button?"button":field?"field":"label"},{"label",name==""?(field?"Text field":"Control"):name},{"focused",c.HasKeyboardFocus},{"rect",Box(rect)}};
                    if(button) {
                        value["pressable"]=c.IsEnabled&&Reversible.Contains(name.ToLowerInvariant());
                        if(node.TryGetCurrentPattern(TogglePattern.Pattern,out object toggle)){
                            value["checked"]=((TogglePattern)toggle).Current.ToggleState==ToggleState.On;
                            value["role"]="toggle";
                        }
                    }

                    if(field){
                        string selection="";
                        if(node.TryGetCurrentPattern(TextPattern.Pattern,out object tp)){
                            var selections=((TextPattern)tp).GetSelection();
                            if(selections.Length==1) selection=selections[0].GetText(3501)??"";
                        }
                        if(selection.Length>0&&selection.Length<=3500) {
                            value["text"]=selection;
                            value["selected"]=true;
                        }
                        // Windows UIA ValuePattern always replaces the WHOLE value.
                        // Never substitute it for an arbitrary rich-text selection.
                        if(c.HasKeyboardFocus&&type==ControlType.Edit&&node.TryGetCurrentPattern(ValuePattern.Pattern,out object vp)) {
                            var current=((ValuePattern)vp).Current;
                            var existing=current.Value??"";
                            if(existing.Length<=3500&&(selection==""||existing==selection)) {
                                value["text"]=existing;
                                value["editable"]=c.IsEnabled&&!current.IsReadOnly;
                            }
                        }
                    }
                    Elements.Add(id,node);
                    Items.Add(value);
                    if(scroll){
                        var sid="scroll:"+id;
                        Elements.Add(sid,node);
                        Items.Add(new Dict{{"id",sid},{"label","Page"},{"role","scroll"},{"rect",Box(rect)},{"position",((ScrollPattern)sp).Current.VerticalScrollPercent}});
                    }
                }
            }
            if(button||type==ControlType.Edit) return;
            var child=tree.GetFirstChild(node);
            while(child!=null && visited<450 && Items.Count<90 && clock.ElapsedMilliseconds<=1800){
                Visit(child,depth+1);
                child=tree.GetNextSibling(child);
            }
        }
    }

    static Dict Apply(Dict q,Snapshot shot) {
        var previous=last;
        last=null;
        if(previous==null||previous.Revision!=shot.Revision||shot.Protected||Get(q,"key")!=target.Ref||Get(q,"revision")!=shot.Revision) throw Stale();
        Dict action=(Dict)q["action"];
        var id=Get(action,"id");
        var node=shot.Elements[id];
        if(!Automation.Compare(previous.Elements[id],node)||node.Current.IsPassword||!node.Current.IsEnabled) throw Stale();
        var item=shot.Items.First(v=>Get(v,"id")==id);
        bool ok=false;
        switch(Get(action,"verb")){
          case "replace":
            string text=Get(action,"value");
            if(!Equals(item["editable"],true)||text==null||text.Length>3500||text.Contains("\0")) throw Stale();
            var vp=(ValuePattern)node.GetCurrentPattern(ValuePattern.Pattern);
            if(vp.Current.Value!=Get(item,"text")) throw Stale();
            vp.SetValue(text);
            ok=vp.Current.Value==text;
            break;
          case "press":
            if(!Equals(item["pressable"],true)||!Reversible.Contains(node.Current.Name.ToLowerInvariant())) throw Stale();
            if(node.TryGetCurrentPattern(TogglePattern.Pattern,out object tp)){
                var t=(TogglePattern)tp;
                var before=t.Current.ToggleState;
                t.Toggle();
                ok=t.Current.ToggleState!=before;
            }else ((InvokePattern)node.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
            break;
          case "scroll":
            if(Get(item,"role")!="scroll") throw Stale();
            var s=(ScrollPattern)node.GetCurrentPattern(ScrollPattern.Pattern);
            var down=Get(action,"direction")=="down";
            if(!down&&Get(action,"direction")!="up") throw Stale();
            var small=action.TryGetValue("small",out var little)&&Equals(little,true);
            var initial=s.Current.VerticalScrollPercent;
            s.Scroll(ScrollAmount.NoAmount, small
                ? (down?ScrollAmount.SmallIncrement:ScrollAmount.SmallDecrement)
                : (down?ScrollAmount.LargeIncrement:ScrollAmount.LargeDecrement));
            ok=down?s.Current.VerticalScrollPercent>initial:s.Current.VerticalScrollPercent<initial;
            break;
          default:throw Stale();
        }
        return new Dict{{"verified",ok}};
    }
    static Dict Request(Dict q) {
        string op=Get(q,"op");
        if(op=="status")return new Dict{{"trusted",true},{"capture",true}};
        if(op=="close"){options.Clear();last=null;target=null;return new Dict();}
        if(op=="list")return ListWindows(q.TryGetValue("onlyPid",out var only)?Convert.ToInt32(only):0);
        if(op=="link"){
            target=options[Get(q,"ref")];
            options.Clear();
            last=null;
        }
        if(target==null) throw Stale();
        var shot=new Snapshot(target);
        if(op=="capture"&&!shot.Protected)return new Dict{{"id",target.Handle.ToInt64().ToString()}};
        if(op=="link"||op=="inspect"){last=shot;return shot.Result;}
        if(op=="perform")return Apply(q,shot);
        throw Stale();
    }
    [MTAThread]
    static void Main(){
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        Console.InputEncoding=new UTF8Encoding(false);
        Console.OutputEncoding=new UTF8Encoding(false);
        string line;
        while((line=Console.ReadLine())!=null){
            try{
                if(line.Length>65536) throw Stale();
                var response=Request(Json.Deserialize<Dict>(line));
                Console.WriteLine(Json.Serialize(new Dict{{"ok",true},{"data",response}}));
            }catch{ Console.WriteLine("{\"ok\":false,\"error\":\"unavailable\"}"); }
        }
    }
}
