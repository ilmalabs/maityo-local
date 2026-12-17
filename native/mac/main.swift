import Foundation
import AppKit
import ApplicationServices
import CryptoKit

// One short-lived process per approved link. No shell, keyboard injection, clipboard or file access.
typealias Object = [String: Any]
enum Failure: Error { case permission, stale, invalid, protected, unavailable }

func read(_ e:AXUIElement,_ key:String) -> CFTypeRef? {
    var v: CFTypeRef?
    return AXUIElementCopyAttributeValue(e, key as CFString, &v) == .success ? v : nil
}
func string(_ e:AXUIElement,_ key:String)->String { read(e,key) as? String ?? "" }
func settable(_ e:AXUIElement,_ key:String)->Bool {
    var result: DarwinBoolean = false
    return AXUIElementIsAttributeSettable(e,key as CFString,&result) == .success && result.boolValue
}
func list(_ e:AXUIElement,_ key:String,limit:Int = 64) -> [AXUIElement] {
    var items:CFArray?
    guard AXUIElementCopyAttributeValues(e,key as CFString,0,limit,&items) == .success else {return []}
    return items as? [AXUIElement] ?? []
}
func rect(_ e:AXUIElement) -> CGRect? {
    var p=CGPoint.zero, s=CGSize.zero
    guard let origin=read(e,"AXPosition"), let size=read(e,"AXSize"),
          CFGetTypeID(origin)==AXValueGetTypeID(), CFGetTypeID(size)==AXValueGetTypeID(),
          AXValueGetValue(origin as! AXValue,.cgPoint,&p),
          AXValueGetValue(size as! AXValue,.cgSize,&s),
          s.width>0,s.height>0,p.x.isFinite,p.y.isFinite else {return nil}
    return CGRect(origin:p,size:s)
}
func coords(_ r:CGRect)->Object { ["x":r.minX,"y":r.minY,"width":r.width,"height":r.height] }
func permitted(_ app:NSRunningApplication)->Bool {
    let id=(app.bundleIdentifier ?? "").lowercased()
    let blocked=["keychain","password","bitwarden","authenticator","1password","terminal","iterm","kitty","wezterm","systempreferences","pinentry","maityo.local","keeper","dashlane","securityagent","wallet","lastpass","protonpass","keepass"]
    return app.activationPolicy == .regular && !id.isEmpty && !app.isTerminated && !blocked.contains(where:id.contains)
}
struct Window {
    let app:NSRunningApplication
    let element:AXUIElement
    let ref=UUID().uuidString
    var title:String {
        let appName=app.localizedName ?? "Application"
        let name=string(element,"AXTitle")
        return name.isEmpty ? appName : appName+" · "+String(name.prefix(150))
    }
    func validate()throws ->CGRect {
        guard permitted(app),!app.isHidden, string(element,"AXRole")=="AXWindow",
              read(element,"AXMinimized") as? Bool != true,
              list(element,"AXSheets",limit:1).isEmpty,
              let frame=rect(element) else {throw Failure.stale}
        return frame
    }
    func captureID(_ r:CGRect)->String {
        guard CGPreflightScreenCaptureAccess(),
              let windows=CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [Object] else {return ""}
        let hits=windows.filter { info in
            guard info[kCGWindowOwnerPID as String] as? Int32 == app.processIdentifier,
                  info[kCGWindowLayer as String] as? Int == 0,
                  let b=info[kCGWindowBounds as String] as? [String:CGFloat] else {return false}
            return abs((b["X"] ?? .infinity)-r.minX)<1 && abs((b["Y"] ?? .infinity)-r.minY)<1 &&
                abs((b["Width"] ?? .infinity)-r.width)<1 && abs((b["Height"] ?? .infinity)-r.height)<1
        }
        if hits.count==1, let id=hits.first?[kCGWindowNumber as String] as? Int { return String(id) }
        return ""
    }
}

let protectedWords=["password","secure","passcode","verification code","login","bank","security code","credit card","payment","authentication","one-time","sign in","account number","pin code","secret","wallet","credential"]
func sensitive(_ s:String)->Bool {protectedWords.contains(where:s.lowercased().contains)}
let allowedPress=Set(["bold","italic","underline","zoom in","zoom out","show sidebar","hide sidebar","next page","previous page","blue button","expand","collapse","show details","hide details","show ruler","hide ruler","wrap text","word wrap","reading mode","list view","grid view","icon view","fit to width","fit to page","next slide","previous slide","align left","align right","center align","back to top","select all","next tab","previous tab","back","forward"])
struct Entry {
    let node:AXUIElement
    let info:Object
    let property:String
    let proof:String
}
struct Snapshot {
    var items:[Entry]=[]
    var blocked=false
    var visited=0
    let window:Window
    let frame:CGRect
    var revision=""
    var output:Object=[:]
    let began=ProcessInfo.processInfo.systemUptime
    init(_ window:Window)throws {
        self.window=window
        self.frame=try window.validate()
        if sensitive(window.title) {throw Failure.protected}
        visit(window.element,path:"w")
        let payload:Object=["key":window.ref,"title":window.title,"items":items.map(\.info),
                            "bounds":coords(frame),"protected":blocked,"pid":window.app.processIdentifier]
        let data=try JSONSerialization.data(withJSONObject:[payload,items.map(\.proof)],options:.sortedKeys)
        revision=SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()
        output=payload
        output["revision"]=revision
        output["active"]=window.app.isActive
        output["idleMs"]=min(1e7,1000*min(CGEventSource.secondsSinceLastEventType(.combinedSessionState,eventType:.keyDown),CGEventSource.secondsSinceLastEventType(.combinedSessionState,eventType:.leftMouseDown)))
    }

    mutating func visit(_ node:AXUIElement,path:String){
        if visited>=450 || items.count>=90 || path.count>75 || ProcessInfo.processInfo.systemUptime-began>1.8 { return }
        visited+=1
        let role=string(node,"AXRole")
        let sub=string(node,"AXSubrole")
        if role=="AXSheet" || role=="AXDialog" || sub=="AXSecureTextField" || sub=="AXSystemDialog" {
            blocked=true;return
        }
        let field=["AXTextArea","AXTextField","AXComboBox"].contains(role)
        let button=["AXButton","AXCheckBox","AXDisclosureTriangle","AXRadioButton","AXSwitch"].contains(role)
        let scroll=role=="AXScrollBar" && string(node,"AXOrientation")=="AXVerticalOrientation"
        let focused=read(node,"AXFocused") as? Bool == true
        if (field || button || scroll || role=="AXLink" || role=="AXStaticText" || role=="AXHeading" || (focused && role=="AXWebArea")),
           let box=rect(node), box.intersects(frame){
            let attr=[string(node,"AXTitle"),string(node,"AXDescription"),string(node,"AXPlaceholderValue")]
            let title=attr.first{!$0.isEmpty} ?? ""
            if sensitive(title){blocked=true;return}
            let label=title.isEmpty ? (scroll ? "Page" : (field ? "Text field" : String(role.dropFirst(2)))) : title
            let enabled=read(node,"AXEnabled") as? Bool != false
            var info:Object=["id":path,"role":(button ? "button" : field ? "field" : scroll ? "scroll" : "label"),
                             "label":String(label.prefix(140)),"rect":coords(box.intersection(frame)),
                             "focused":focused]
            var property="", proof=""
            if button {
                info["pressable"]=enabled && allowedPress.contains(label.lowercased())
                if ["AXCheckBox","AXRadioButton","AXSwitch","AXDisclosureTriangle"].contains(role),
                   let v=read(node,"AXValue") as? NSNumber {
                    info["role"]="toggle"
                    info["checked"]=v.boolValue
                }
            } else if scroll {
                property="AXValue"
                info["position"]=(read(node,"AXValue") as? NSNumber)?.doubleValue ?? 0
            } else if field || focused {
                // Only collect the chosen selection, or a focused short field. Never retrieve a password.
                let selection=string(node,"AXSelectedText")
                if !selection.isEmpty {
                    if selection.count>3500 {info["label"]="Select less text"}
                    else {
                        property="AXSelectedText"
                        info["role"]="field"
                        info["text"]=selection
                        info["selected"]=true
                        if let range=selectionRange(node) { proof=String(range.location)+":"+String(range.length) }
                    }
                } else if focused && field {
                    let val=string(node,"AXValue")
                    if val.count<=3500 {info["text"]=val; property="AXValue"}
                }
                info["editable"]=enabled && !property.isEmpty && settable(node,property)
            } else if role=="AXStaticText" && title.isEmpty {
                let text=string(node,"AXValue")
                if sensitive(text) {blocked=true;return}
                if !text.isEmpty {info["label"]=String(text.prefix(140))}
            }
            items.append(Entry(node:node,info:info,property:property,proof:proof))
        }
        if !field && !button && !scroll && role != "AXStaticText" {
            for (i,child) in list(node,"AXChildren",limit:100).enumerated(){
                visit(child,path:path+"."+String(i))
            }
        }
    }
}

func selectionRange(_ node:AXUIElement)->CFRange? {
    var range=CFRange()
    guard let v=read(node,"AXSelectedTextRange"),CFGetTypeID(v)==AXValueGetTypeID(),AXValueGetValue(v as! AXValue,.cfRange,&range) else {return nil}
    return range
}

final class Broker {
    var options:[Window]=[]
    var window:Window?
    var last:Snapshot?
    func handle(_ q:Object)throws ->Object {
        let command=q["op"] as? String ?? ""
        if command=="status" {return ["trusted":AXIsProcessTrusted(),"capture":CGPreflightScreenCaptureAccess()]}
        if command=="close" {window=nil; options=[]; last=nil; return [:]}
        guard AXIsProcessTrusted() else {throw Failure.permission}
        if command=="list" {
            options=[]
            for app in NSWorkspace.shared.runningApplications where permitted(app) && !app.isHidden {
                if let only=q["onlyPid"] as? Int,Int(app.processIdentifier) != only {continue}
                let root=AXUIElementCreateApplication(app.processIdentifier)
                AXUIElementSetMessagingTimeout(root,0.25)
                for e in list(root,"AXWindows",limit:25){
                    let w=Window(app:app,element:e)
                    if (try? w.validate()) != nil && !sensitive(w.title) {options.append(w)}
                }
            }
            return ["windows":options.map {["ref":$0.ref,"title":$0.title]}]
        }
        if command=="link" {
            guard let match=options.first(where:{$0.ref==q["ref"] as? String}) else {throw Failure.stale}
            window=match; options=[]; last=nil
        }
        guard let w=window else {throw Failure.stale}
        let snapshot=try Snapshot(w)
        if command=="capture" {
            guard !snapshot.blocked else {throw Failure.protected}
            return ["id":w.captureID(snapshot.frame)]
        }
        if command=="inspect" || command=="link" {
            last=snapshot
            return snapshot.output
        }
        guard command=="perform", let action=q["action"] as? Object, let id=action["id"] as? String,
              let old=last,old.window.ref==w.ref, q["key"] as? String==w.ref,
              q["revision"] as? String==snapshot.revision,old.revision==snapshot.revision,
              let item=snapshot.items.first(where:{$0.info["id"] as? String==id}),
              let previous=old.items.first(where:{$0.info["id"] as? String==id}),
              CFEqual(previous.node,item.node), !snapshot.blocked else { throw Failure.stale }
        last=nil
        let node=item.node
        let kind=action["verb"] as? String
        if kind=="replace",item.info["editable"] as? Bool==true,
           let val=action["value"] as? String,val.utf16.count<=7000, !val.contains("\0") {
            let range=selectionRange(node)
            guard item.property=="AXValue" || (item.property=="AXSelectedText" && range != nil),
                  string(node,item.property)==item.info["text"] as? String,
                  AXUIElementSetAttributeValue(node,item.property as CFString,val as CFString) == .success else {throw Failure.unavailable}
            if item.property=="AXSelectedText",var check=range{
                check.length=val.utf16.count
                var result:CFTypeRef?
                let ok=AXUIElementCopyParameterizedAttributeValue(node,"AXStringForRange" as CFString,AXValueCreate(.cfRange,&check)!,&result)
                return ["verified":ok == .success && result as? String==val,"range":true]
            }
            return ["verified":string(node,item.property)==val]
        }
        if kind=="press",item.info["pressable"] as? Bool==true {
            guard AXUIElementPerformAction(node,"AXPress" as CFString) == .success else {throw Failure.unavailable}
            if let oldValue=item.info["checked"] as? Bool,let v=read(node,"AXValue") as? NSNumber{
                return ["verified":v.boolValue != oldValue]
            }
            return ["verified":false]
        }
        if kind=="scroll",item.info["role"] as? String=="scroll",let before=item.info["position"] as? Double {
            guard let direction=action["direction"] as? String, ["down","up"].contains(direction) else {throw Failure.invalid}
            let delta=action["small"] as? Bool==true ? 0.06 : 0.2
            let value=max(0,min(1,before+(direction=="down" ? delta : -delta)))
            guard AXUIElementSetAttributeValue(node,"AXValue" as CFString,NSNumber(value:value)) == .success else {throw Failure.unavailable}
            let after=(read(node,"AXValue") as? NSNumber)?.doubleValue ?? before
            return ["verified":before != after && abs(value-after)<0.05]
        }
        throw Failure.invalid
    }
}

let broker=Broker()
while let line=readLine() {
    autoreleasepool {
        var reply:Object=[:]
        do {
            guard line.utf8.count<=65536,let request=try JSONSerialization.jsonObject(with:Data(line.utf8)) as? Object else {throw Failure.invalid}
            reply=["ok":true,"data":try broker.handle(request)]
        } catch let failure as Failure { reply=["ok":false,"error":String(describing:failure)] }
        catch {reply=["ok":false,"error":"unavailable"]}
        if let data=try? JSONSerialization.data(withJSONObject:reply){FileHandle.standardOutput.write(data+Data([10]))}
    }
}
