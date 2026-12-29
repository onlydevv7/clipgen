"""Clip Generator by Dev: finds lively moments in gameplay and exports 9:16 clips."""
import os, shutil, subprocess, tempfile, threading
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
import numpy as np

FPS, W, H, RATE = 4, 64, 36, 8000
NOWIN = getattr(subprocess, "CREATE_NO_WINDOW", 0)

def stream(path, args, chunk):
    """Read ffmpeg output one second at a time, so large files use little memory."""
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", path, *args, "-"],
                         stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, creationflags=NOWIN)
    while True:
        data = p.stdout.read(chunk)
        if not data:
            break
        yield data
    p.wait()

def analyze(path, say=lambda s: None):
    motion, cuts, prev = [], [], None
    for data in stream(path, ["-an", "-vf", f"fps={FPS},scale={W}:{H}", "-pix_fmt", "gray",
                              "-f", "rawvideo"], W * H * FPS):
        n = len(data) // (W * H)
        if not n:
            continue
        f = np.frombuffer(data[:n * W * H], np.uint8).reshape(n, -1).astype(np.int16)
        d = np.abs(np.diff(np.vstack([f[:1] if prev is None else prev, f]), axis=0)).mean(axis=1)
        prev = f[-1:]
        motion.append(d.mean())
        cuts.append(d.max())
        if len(motion) % 30 == 0:
            say(f"Scanning video: {len(motion) // 60}m {len(motion) % 60}s")
    if not motion:
        raise ValueError("Could not read this video. It may be damaged.")
    say("Scanning audio...")
    loud = []
    for data in stream(path, ["-vn", "-ac", "1", "-ar", str(RATE), "-f", "s16le"], RATE * 2):
        a = np.frombuffer(data[:len(data) // 2 * 2], np.int16).astype(np.float32)
        loud.append(np.sqrt(np.mean(a * a)) if a.size else 0)
    return np.array(motion), np.array(cuts), np.array(loud)

def unusual(x, floor):
    """How far each second stands out from the rest of this recording (0 to 8)."""
    med = np.median(x)
    spread = max(np.median(np.abs(x - med)) * 1.5, floor)
    return np.clip((x - med) / spread, 0, 8)

def pick(motion, cuts, loud, count, length):
    n = len(motion)
    loud = np.pad(loud[:n], (0, max(0, n - len(loud))))
    jump = np.array([max(0, loud[i] - np.median(loud[max(0, i - 6):i + 1])) for i in range(n)])
    mv, sc, au = unusual(motion, 1.5), unusual(cuts, 4), unusual(jump, 300)
    visual = np.maximum(mv, sc)
    # Sound only adds points when something also happens on screen
    score = visual + au * np.minimum(visual / 2, 1)
    found = []
    for i in np.argsort(score)[::-1]:
        if score[i] < 2 or len(found) == count:
            break
        start = max(0, min(int(i) - int(length * 0.6), n - length))
        if any(abs(start - f["start"]) < length for f in found):
            continue
        why = [t for t, v in (("movement", mv[i]), ("scene change", sc[i]), ("sound jump", au[i])) if v >= 2]
        found.append({"start": start, "length": min(length, n), "score": float(score[i]),
                      "why": " + ".join(why) or "mixed activity"})
    return found

def export(src, clip, out, hook=""):
    vf = ("split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=25:2[bg];"
          "[b]scale=1080:1920:force_original_aspect_ratio=decrease:force_divisible_by=2[fg];"
          "[bg][fg]overlay=(W-w)/2:(H-h)/2,fps=30,setsar=1")
    with tempfile.TemporaryDirectory() as tmp:
        if hook:
            with open(os.path.join(tmp, "hook.txt"), "w", encoding="utf-8") as f:
                f.write(hook)
            font = r"C:\Windows\Fonts\arialbd.ttf"
            opt = ""
            if os.path.exists(font):
                shutil.copy(font, os.path.join(tmp, "font.ttf"))
                opt = "fontfile=font.ttf:"
            size = min(64, int(1700 / max(len(hook), 1)))
            vf += (f",drawtext={opt}textfile=hook.txt:expansion=none:fontsize={size}:fontcolor=white:"
                   "borderw=5:bordercolor=black:x=(w-text_w)/2:y=300")
        r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(clip["start"]), "-i", os.path.abspath(src),
                            "-t", str(clip["length"]), "-filter_complex", vf, "-c:v", "libx264", "-crf", "20",
                            "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
                            "-movflags", "+faststart", os.path.abspath(out)],
                           cwd=tmp, capture_output=True, text=True, errors="replace", creationflags=NOWIN)
    if r.returncode:
        raise RuntimeError(r.stderr[-600:])

def main():
    root = tk.Tk()
    root.title("Clip Generator by Dev")
    state = {"src": None, "dir": None, "clips": []}
    status = tk.StringVar(value="Choose a gameplay recording.")
    count, length, hook = tk.IntVar(value=5), tk.IntVar(value=18), tk.StringVar()
    say = lambda s: root.after(0, status.set, s)

    def run(job):
        for b in buttons:
            b.config(state="disabled")
        def work():
            try:
                job()
            except Exception as e:
                root.after(0, messagebox.showerror, "Problem", str(e))
            root.after(0, lambda: [b.config(state="normal") for b in buttons])
        threading.Thread(target=work, daemon=True).start()

    def find():
        src = filedialog.askopenfilename(filetypes=[("Video", "*.mp4 *.mov *.mkv *.webm")])
        if not src:
            return
        n, secs = count.get(), length.get()
        state.update(src=src, dir=os.path.splitext(src)[0] + "_clips", clips=[])
        box.delete(0, "end")
        def job():
            clips = pick(*analyze(src, say), n, secs)
            os.makedirs(state["dir"], exist_ok=True)
            for i, c in enumerate(clips, 1):
                say(f"Exporting clip {i} of {len(clips)}...")
                export(src, c, os.path.join(state["dir"], f"clip_{i}.mp4"))
                state["clips"].append(c)
                m, s = divmod(c["start"], 60)
                root.after(0, box.insert, "end", f"Clip {i}  at {m}:{s:02d}  score {c['score']:.1f}  ({c['why']})")
            say(f"Done: {len(clips)} clips saved in {state['dir']}" if clips else "No standout moments found.")
        run(job)

    def add_hook():
        sel, text = box.curselection(), hook.get().strip()
        if not sel or not text:
            messagebox.showinfo("Hook", "Select a clip and type your hook first.")
            return
        i = sel[0]
        def job():
            say("Adding hook...")
            out = os.path.join(state["dir"], f"clip_{i + 1}_hook.mp4")
            export(state["src"], state["clips"][i], out, text)
            say(f"Saved {out}")
        run(job)

    top = ttk.Frame(root, padding=10)
    top.pack(fill="both", expand=True)
    for label, var, lo, hi in (("Number of clips", count, 1, 8), ("Seconds per clip", length, 10, 30)):
        ttk.Label(top, text=label).pack(anchor="w")
        ttk.Spinbox(top, from_=lo, to=hi, textvariable=var).pack(anchor="w")
    b1 = ttk.Button(top, text="Choose video and find clips", command=find)
    b1.pack(pady=8)
    box = tk.Listbox(top, width=75, height=8, exportselection=False)
    box.pack(fill="both", expand=True)
    box.bind("<Double-Button-1>", lambda e: box.curselection() and os.startfile(
        os.path.join(state["dir"], f"clip_{box.curselection()[0] + 1}.mp4")))
    ttk.Label(top, text="Hook text for the selected clip (no emoji)").pack(anchor="w")
    ttk.Entry(top, textvariable=hook).pack(fill="x")
    b2 = ttk.Button(top, text="Save copy with hook", command=add_hook)
    b2.pack(pady=8)
    ttk.Label(top, textvariable=status, wraplength=450).pack(anchor="w")
    buttons = [b1, b2]
    if not shutil.which("ffmpeg"):
        messagebox.showerror("FFmpeg missing", "Install FFmpeg, then restart this app.")
    root.mainloop()

if __name__ == "__main__":
    main()
