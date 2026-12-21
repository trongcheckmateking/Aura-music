"""Use the same fresh emulator as emulator.sh. No communication with personal devices."""
import os
import re
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

assert os.environ.get('ANDROID_SERIAL') == 'emulator-5554'
def adb(*args):
    return subprocess.check_output(['adb', *args])

assert adb('shell', 'getprop','ro.kernel.qemu').strip()==b'1'
def control(name):
    adb('shell', 'uiautomator', 'dump', '/sdcard/mint.xml')
    root = ET.fromstring(adb('exec-out','cat','/sdcard/mint.xml'))
    def names(node):
        return node.get('content-desc'), node.get('text')
    nodes=list(root.iter('node'))
    for node in nodes:
        if name in names(node):
            x,y,r,b=map(int,re.findall(r'\d+',node.get('bounds')))
            return x,y,r,b
    raise AssertionError((name, list(map(names,nodes))[:40]))

def tap(name):
    x,y,r,b=control(name)
    adb('shell','input','tap',str((x+r)//2),str((y+b)//2))

def capture(name):
    data=adb('exec-out','screencap','-p')
    assert data.startswith(b'\x89PNG')
    Path('build/'+name+'.png').write_bytes(data)

control('Phát ngay')
capture('kham-pha')
tap('Nghệ sĩ')
control('Xem bài hát · Gác Mây')
tap('Cá nhân')
x,y,r,b=control('Độ trong của kính')
adb('shell','input','swipe',str(x+45),str((y+b)//2),str(r-12),str((y+b)//2),'410')
control('100%')
capture('ca-nhan')
tap('Dùng nền sáng')
control('100%')
tap('Khám phá')
control('Phát ngay')
capture('sang')
tap('Phát ngay')
print('PASS native launch, artist shelves, glass slider, theme switch and playback button')
