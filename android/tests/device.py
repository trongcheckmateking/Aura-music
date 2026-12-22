"""Use the same fresh emulator as emulator.sh. No communication with personal devices."""
import os
import time
import re
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

assert os.environ.get('ANDROID_SERIAL') == 'emulator-5554'
def adb(*args):
    return subprocess.check_output(['adb', *args])

assert adb('shell', 'getprop','ro.kernel.qemu').strip()==b'1'
def control(name):
    for attempt in range(4):
        try:
            output=adb('shell', 'uiautomator', 'dump', '/sdcard/mint.xml')
            if b'dumped to' in output:
                root = ET.fromstring(adb('exec-out','cat','/sdcard/mint.xml'))
                break
        except (ET.ParseError,subprocess.CalledProcessError):
            pass
        time.sleep(.4)
    else:
        raise AssertionError("Failed to read view hierarchy for "+name)
    def names(node):
        return node.get('content-desc'), node.get('text')
    nodes=list(root.iter('node'))
    for node in nodes:
        if name in names(node):
            x,y,r,b=map(int,re.findall(r'\d+',node.get('bounds')))
            return x,y,r,b
    raise AssertionError((name, list(map(names,nodes))[:40]))

def tap(name):
    print('Tapping', name, flush=True)
    x,y,r,b=control(name)
    adb('shell','input','tap',str((x+r)//2),str((y+b)//2))
    time.sleep(.45)

def capture(name):
    data=adb('exec-out','screencap','-p')
    assert data.startswith(b'\x89PNG')
    Path('build/'+name+'.png').write_bytes(data)

control('Phát ngay')
control('Xem bài hát · Lo-fi')
capture('kham-pha')
tap('Nhạc online')
control('Mở Nơi này có anh · Sơn Tùng M-TP')
control('YouTube')
assert b'Jamendo' not in adb('exec-out','cat','/sdcard/mint.xml')
capture('online')
tap('Tìm hoặc mở liên kết')
control('Hãy nhập từ 2 đến 120 ký tự. Bạn vẫn có thể dán liên kết hoặc chọn gợi ý.')
tap('Đóng')
tap('Nghệ sĩ')
control('Xem bài hát · Gác Mây')
tap('Cá nhân')
tap("Kết nối AURA")
control("Kho nhạc AURA")
tap("Album đã lưu")
control("Quay lại")
tap("Đóng")
x,y,r,b=control('Độ trong của kính')
adb('shell','input','swipe',str(x+45),str((y+b)//2),str(r-2),str((y+b)//2),'410')
# End precisely at max even when the emulator coalesces the final swipe event.
adb('shell','input','tap',str(r-2),str((y+b)//2))
control('100%')
capture('ca-nhan')
tap('Dùng nền sáng')
control('100%')
tap('Khám phá')
control('Phát ngay')
capture('sang')
tap('Phát ngay')
print('PASS native launch, artist shelves, glass slider, theme switch and playback button')
