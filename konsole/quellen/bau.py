#!/usr/bin/env python3
"""Baut nes.wasm und snes.wasm.  Braucht: pip install ziglang, dazu die beiden Kerne:
  git clone https://github.com/libretro/libretro-fceumm fceumm   (GPL-2.0)
  git clone https://github.com/libretro/snes9x snes9x            (nur nicht-kommerziell)
Aufruf: python3 bau.py <Ordner mit fceumm und snes9x> <Zielordner>"""
import sys, os, glob, subprocess, concurrent.futures as cf
HIER = os.path.dirname(os.path.abspath(__file__)); Q, ZIEL = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
ZIG = [sys.executable, "-m", "ziglang"]; ART = ["-target", "wasm32-wasi", "-O3", "-DNDEBUG", "-fno-strict-aliasing", "-fno-sanitize=all", "-w", "-mbulk-memory"]
AUS = ["-mexec-model=reactor", "-Wl,--export=_initialize", "-Wl,-z,stack-size=1048576", "-Wl,--initial-memory=50331648", "-Wl,--max-memory=536870912", "-s"]
def bauen(name, quellen, flags, cxx):
    tmp = f"/tmp/emu-bau/{name}"; os.makedirs(tmp, exist_ok=True); objekte = []
    def eins(q):
        o = f"{tmp}/{q.replace('/', '_')}.o"; istc = q.endswith(".c")
        if not os.path.exists(o) or os.path.getmtime(o) < os.path.getmtime(q):
            r = subprocess.run(ZIG + (["cc"] if istc else ["c++", "-std=c++17", "-fno-exceptions", "-fno-rtti"]) + ART + flags + ["-c", q, "-o", o], capture_output=True, text=True)
            if r.returncode: return q, r.stderr[-1500:], o
        return q, "", o
    with cf.ThreadPoolExecutor(os.cpu_count()) as ex:
        for q, f, o in ex.map(eins, quellen):
            if f: print("FEHLER", q, f)
            objekte.append(o)
    r = subprocess.run(ZIG + ["c++" if cxx else "cc", "-target", "wasm32-wasi", "-O3"] + AUS + objekte + ["-o", f"{ZIEL}/{name}.wasm"], capture_output=True, text=True)
    print(name, "ok" if not r.returncode else r.stderr[-3000:], os.path.getsize(f"{ZIEL}/{name}.wasm") if os.path.exists(f"{ZIEL}/{name}.wasm") else "")
if len(sys.argv) < 4 or sys.argv[3] == "nes":
    S = f"{Q}/fceumm/src"; L = f"{S}/drivers/libretro/libretro-common"
    namen = "cart cheat crc32 fceu-endian fceu-memory fceu fds fds_apu file filter general input md5 nsf palette ppu sound state video vsuni ines unif x6502".split()
    qu = glob.glob(f"{S}/boards/*.c") + glob.glob(f"{S}/input/*.c") + [f"{S}/{n}.c" for n in namen] + [f"{S}/drivers/libretro/libretro.c", f"{S}/drivers/libretro/libretro_dipswitch.c"]
    qu += [f"{L}/{n}.c" for n in "compat/compat_posix_string compat/compat_snprintf compat/compat_strl compat/fopen_utf8 encodings/encoding_utf file/file_path file/file_path_io streams/file_stream streams/file_stream_transforms streams/memory_stream string/stdstring time/rtime vfs/vfs_implementation".split() if os.path.exists(f"{L}/{n}.c")]
    bauen("nes", qu + [f"{HIER}/rahmen.c"], ["-DKERN_NES", "-D__LIBRETRO__", "-DPATH_MAX=1024", "-DFCEU_VERSION_NUMERIC=9901", "-DFRONTEND_SUPPORTS_RGB565", "-DHAVE_ASPRINTF", "-I" + S + "/drivers/libretro", f"-I{L}/include", "-I" + S], False)
if len(sys.argv) < 4 or sys.argv[3] == "snes":
    S = f"{Q}/snes9x"; L = f"{S}/libretro/libretro-common"
    c = "c4emu msu1 zipfile srtc obc1 bsflash tile bsx spc7110 fxemu sdd1 seta sa1hw dsp filter/snes_ntsc".split()
    x = "apu/apu apu/bapu/dsp/sdsp apu/bapu/smp/smp apu/bapu/smp/smp_state cheats2 clip controls cpu cpuexec cpuops crosshairs dma gfx globals loadzip memmap ppu sa1 sa1cpu snapshot sha256 bml fscompat libretro/libretro".split()
    qu = [f"{S}/{n}.c" for n in c] + [f"{S}/{n}.cpp" for n in x]
    qu += [f"{L}/{n}.c" for n in "compat/compat_posix_string compat/compat_strcasestr compat/compat_snprintf compat/compat_strl compat/fopen_utf8 encodings/encoding_utf encodings/encoding_crc32 encodings/encoding_deflate features/features_cpu file/file_path file/file_path_io streams/file_stream streams/file_stream_transforms string/rstrtod string/stdstring time/rtime vfs/vfs_implementation vfs/vfs_hybrid file/retro_dirent".split()]
    bauen("snes", [q for q in qu if os.path.exists(q)] + [f"{HIER}/rahmen.c"], ["-D__LIBRETRO__", "-DHAVE_STDINT_H", "-DHAVE_STRINGS_H", "-DRIGHTSHIFT_IS_SAR", "-DALLOW_CPU_OVERCLOCK", "-DSKIP_STDIO_REDEFINES", f"-I{S}/libretro", f"-I{L}/include", f"-I{S}", f"-I{S}/apu", f"-I{S}/apu/bapu"], True)
