import AppKit
import Foundation

// Disposable native accessibility target. No network, user files or keystroke injection.
// Don't let an unrelated physical keystroke become input to a test or its log.
// Only AppKit's accessibility bridge and the private test pipe change the field.
final class FixtureWindow: NSWindow {
    override func sendEvent(_ event:NSEvent){
        if event.type == .keyDown || event.type == .keyUp { return }
        super.sendEvent(event)
    }
}
let application=NSApplication.shared
application.setActivationPolicy(.regular)
let window=FixtureWindow(contentRect:NSRect(x:45,y:154,width:460,height:312),styleMask:[.titled,.closable],backing:.buffered,defer:false)
window.title=CommandLine.arguments[1]
window.isReleasedWhenClosed=false
let content=window.contentView!
let label=NSTextField(labelWithString:"Market Report")
label.font=NSFont.systemFont(ofSize:25,weight:.semibold)
label.frame=NSRect(x:35,y:240,width:280,height:40)
let checkbox=NSButton(checkboxWithTitle:"Bold",target:nil,action:nil)
checkbox.frame=NSRect(x:35,y:200,width:90,height:25)
let field=NSTextField(string:"A very bright morning.")
field.frame=NSRect(x:35,y:150,width:345,height:32)
field.setAccessibilityLabel("Headline")
let disabled=NSButton(title:"Send",target:nil,action:nil)
disabled.frame=NSRect(x:35,y:94,width:95,height:30)
for node in [label,checkbox,field,disabled]{content.addSubview(node)}
let secure=NSSecureTextField(frame:NSRect(x:35,y:38,width:245,height:34))
secure.setAccessibilityLabel("Password")
window.orderFrontRegardless()
func respond(_ s:String){FileHandle.standardOutput.write(Data((s+"\n").utf8))}
DispatchQueue.main.async { respond("ready") }
DispatchQueue.global().async {
    while let line=readLine(){
        DispatchQueue.main.sync {
            switch line {
            case "checked": respond(checkbox.state == .on ? "true":"false")
            case "swap": checkbox.state = .off;respond("ok")
            case "secure": content.addSubview(secure);respond("ok")
            case "text":
                let value = field.currentEditor()?.string ?? field.stringValue
                switch value {
                case "A very bright morning.": respond("original")
                case "A bright morning.": respond("updated")
                default: respond("unexpected")
                }
            case "select":
                window.makeFirstResponder(field)
                field.selectText(nil)
                respond("ok")
            case "quit":application.terminate(nil)
            default:respond("unknown")
            }
        }
    }
    DispatchQueue.main.async{application.terminate(nil)}
}
application.run()
