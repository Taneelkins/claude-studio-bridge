"""Builds the Studio plugin without Rojo (the Windows PC has none): plugin/src -> release/TaruTools-<version>.rbxmx
python scripts/build-rbxmx.py          build, then read it back and compare every script with the source
python scripts/build-rbxmx.py check    compare the installed plugin with the source, writes nothing"""
import os, re, sys
import xml.etree.ElementTree as ET

Root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Src = os.path.join(Root, "plugin", "src")


def Read(path):
    with open(path, encoding="utf8", newline="") as f:
        return f.read().replace("\r\n", "\n")


def Tree(folder, name, ref):
    """One folder as nested items, the way Rojo maps it: init.server.luau makes the folder itself the script."""
    names = sorted(os.listdir(folder))
    init = next((n for n in names if n.startswith("init.")), None)
    items = []
    for n in names:
        path = os.path.join(folder, n)
        if os.path.isdir(path):
            items.append(Tree(path, n, ref))
        elif n.endswith(".luau") and n != init:
            items.append(Item(n, Read(path), "", ref))
    if init:
        return Item(init, Read(os.path.join(folder, init)), "".join(items), ref, name)
    ref[0] += 1
    return f'<Item class="Folder" referent="{ref[0]}"><Properties><string name="Name">{name}</string></Properties>{"".join(items)}</Item>\n'


def Item(file, source, inner, ref, name=None):
    kind = "Script" if file.endswith(".server.luau") else "LocalScript" if file.endswith(".client.luau") else "ModuleScript"
    assert "]]>" not in source, file
    ref[0] += 1
    return (f'<Item class="{kind}" referent="{ref[0]}"><Properties><string name="Name">{name or file.split(".")[0]}</string>'
            f'<ProtectedString name="Source"><![CDATA[{source}]]></ProtectedString></Properties>{inner}</Item>\n')


def Scripts(path):
    """{path in the plugin: (class, source)}"""
    out = {}
    def Walk(node, at):
        for i in node.findall("Item"):
            p = {x.get("name"): x.text or "" for x in i.find("Properties")}
            here = at + "/" + p["Name"]
            if "Source" in p:
                out[here] = (i.get("class"), p["Source"])
            Walk(i, here)
    Walk(ET.parse(path).getroot(), "")
    return out


def Compare(path, text):
    built = Scripts(path)
    wanted = os.path.join(Root, "release", ".compare.rbxmx")
    with open(wanted, "w", encoding="utf8", newline="\n") as f:
        f.write(text)
    try:
        want = Scripts(wanted)
    finally:
        os.remove(wanted)
    bad = [k for k in sorted(set(want) | set(built)) if want.get(k) != built.get(k)]
    print(f"{path}: {len(built)} scripts, " + ("ALL THE SAME as plugin/src" if not bad else "DIFFERENT: " + ", ".join(bad)))
    return not bad


Text = '<roblox version="4">\n' + Tree(Src, "TaruTools", [0]) + "</roblox>\n"
if sys.argv[1:] == ["check"]:
    sys.exit(not Compare(os.path.expandvars(r"%LOCALAPPDATA%\Roblox\Plugins\TaruTools.rbxmx"), Text))
Version = re.search(r'VERSION = "([\d.]+)"', Read(os.path.join(Src, "Config.luau")))[1]
Out = os.path.join(Root, "release", f"TaruTools-{Version}.rbxmx")
with open(Out, "w", encoding="utf8", newline="\n") as f:
    f.write(Text)
sys.exit(not Compare(Out, Text))
