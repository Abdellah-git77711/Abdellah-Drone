# 🚁 Drone Forest — 3D Browser Drone Game

A low-poly 3D drone flight game that runs directly in a mobile browser.
Control a quadcopter over a forest with a winding river, photograph the
world, and record a 3D video of your flight.

---

## 🇬🇧 English

### Overview
- **Graphics**: Low-poly, flat shading (Three.js `flatShading`).
- **Physics**: Cannon-es rigid body for the drone, static colliders for
  trees and rocks, custom terrain collision.
- **Audio**: 100 % synthesized at runtime with the Web Audio API
  (motor hum, wind, impacts). No external `.wav` files are needed.
- **Controls**: two virtual touch joysticks (phone) + keyboard fallback
  (desktop).
- **Camera**: switch between **3rd-person** and **1st-person** with one tap.
- **Video**: record gameplay as WebM/MP4 with audio, download automatically.

### File-by-file breakdown

| File | Purpose |
|------|---------|
| `index.html` | Page shell: canvas, HUD, joysticks, buttons, import map for Three.js & Cannon-es. |
| `style.css` | Mobile-first responsive styles, safe-area support, joystick and button styling. |
| `src/main.js` | Entry point. Sets up renderer, scene, lights, world, physics, drone, camera, audio, controls. Runs the main game loop. |
| `src/world.js` | Procedural forest: terrain mesh with vertex colors, river, instanced trees (trunk + foliage), rocks, grass. Exports `getHeight(x,z)` used by physics/terrain collision. |
| `src/physics.js` | Creates Cannon-es world (gravity, broadphase). Adds static colliders for trees (cylinders) and rocks (spheres). |
| `src/drone.js` | Builds the drone model, physics body, and applies thrust + angular velocity from inputs. Handles terrain collision check, world bounds, mesh sync, and reset. |
| `src/camera.js` | `CameraController` (third/first-person cameras) and `VideoRecorder` (MediaRecorder + canvas.captureStream + audio stream). |
| `src/controls.js` | `Joystick` class (Pointer Events with capture), `KeyboardInput` fallback, `applyDeadzone` helper. |
| `src/audio.js` | `AudioManager`: Web Audio synthesis for motor hum, wind, water ambience, impacts, UI clicks. Exposes a `MediaStream` for recording. |
| `assets/models` | Empty — all geometry is procedural. |
| `assets/sounds` | Empty — all sounds are synthesized. |
| `assets/textures` | Empty — all colors are vertex/material based. |

### Controls

**Mobile (touch):**
- **Left joystick** → pitch & roll (move horizontally).
  - Push up = fly forward, down = fly back, left/right = strafe/roll.
- **Right joystick** → altitude & yaw.
  - Push up = ascend, down = descend, left/right = rotate.
- **👁 button** — toggle 1st / 3rd person view.
- **⏺ button** — start / stop video recording (downloads automatically).
- **↺ button** — reset drone to start.

**Desktop (keyboard):**
- `W A S D` → pitch/roll (left stick)
- `↑ ↓ ← →` → altitude / yaw (right stick)
- `V` → toggle camera view
- `P` → record
- `R` → reset

### Running

1. Extract the zip.
2. Serve the folder with any static web server (needed because ES modules and import maps don't work from `file://`):
   ```bash
   # Python
   python3 -m http.server 8000
   # or Node
   npx serve .
3. Open http://localhost:8000 on your phone or desktop.
4. Tap the screen once to unlock audio.


### How the audio works
All sounds are built at runtime with **Web Audio API** nodes:

· **Drone motor**: two detuned oscillators (saw + square) → lowpass filter → gain.
  Frequency and volume are modulated by throttle.
· **Wind**: looping white-noise buffer → bandpass filter → gain modulated by speed.
· **Water ambience**: looping white-noise → lowpass → low gain.
· **Impact**: short noise burst + low sine "thud" with an exponential envelope.
· **UI click**: quick square-wave blip.

The master bus is also connected to a MediaStreamDestinationNode, so
recorded videos include the game audio.

### Notes
· Verified with Three.js 0.160.0 and cannon-es 0.20.0 via ESM CDN.
· For best performance use a modern mobile browser (Chrome Android / Safari iOS).
· Video export uses MediaRecorder with canvas.captureStream(30). If your
  browser does not support VP9, it falls back to VP8 or MP4.
  

##  العربية 🇸🇦

### نظرة عامة
· **الرسوميات**: Low Poly + Flat Shading (Three.js).
· الفيزياء: جسم صلب للدرون في Cannon-es، تصادم ثابت للأشجار والصخور،
  وتصادم مخصص مع التضاريس.
· **الصوت**: 100% مُولّد وقت التشغيل بـ Web Audio API (صوت المحركات،
  الرياح، الاصطدامات). لا حاجة لأي ملفات .wav خارجية.
· **التحكم**: عصيتان افتراضيتان على الهاتف + دعم لوحة المفاتيح للحاسوب.
· **الكاميرا**: تبديل بين منظور الشخص الثالث والأول بضغطة زر.
· **الفيديو**: تسجيل اللعب كـ WebM/MP4 مع الصوت، وتنزيله تلقائياً.

### شرح كل ملف

| الملف | الوظيفة |
| :--- | :--- |
| `index.html` | هيكل الصفحة: canvas، HUD، العصي، الأزرار، و import map لـ Three.js و Cannon-es. |
| `style.css` | تنسيقات متجاوبة للهاتف مع دعم safe-area وتنسيق العصي والأزرار. |
| `src/main.js` | نقطة الدخول. يُجهّز المُصيّر والمشهد والإضاءة والعالم والفيزياء والدرون والكاميرا والصوت والتحكم. يشغّل حلقة اللعبة الرئيسية. |
| `src/world.js` | توليد الغابة إجرائياً: تضاريس بألوان رؤوس، نهر، أشجار (جذوع + أوراق) بـ InstancedMesh، صخور، وعشب. يُصدّر `getHeight(x,z)` للاستخدام في الفيزياء. |
| `src/physics.js` | إنشاء عالم Cannon-es (جاذبية، broadphase). إضافة أجسام تصادم ثابتة للأشجار (أسطوانات) والصخور (كرات). |
| `src/drone.js` | بناء نموذج الدرون وجسمه الفيزيائي، تطبيق القوة الدافعة والسرعة الزاوية من المدخلات. يتحقق من الاصطدام بالأرض وحدود العالم ويُزامن الشبكة مع الجسم الفيزيائي. |
| `src/camera.js` | `CameraController` (كاميرا الشخص الأول/الثالث) و `VideoRecorder` (MediaRecorder + captureStream + صوت). |
| `src/controls.js` | صنف `Joystick` (Pointer Events مع capture)، `KeyboardInput` للحاسوب، ودالة `applyDeadzone`. |
| `src/audio.js` | `AudioManager`: توليد صوت المحركات والرياح والماء والاصطدامات والأزرار بـ Web Audio. يُتيح MediaStream للتسجيل. |
| `assets/models` | فارغ — كل الأشكال إجرائية. |
| `assets/sounds` | فارغ — كل الأصوات مُولّدة وقت التشغيل. |
| `assets/textures` | فارغ — كل الألوان مواد/رؤوس. |

### التحكم

**الهاتف (اللمس): **
· **العصا اليسرى** → Pitch & Roll (التحرك أفقياً).
  · للأعلى = طيران للأمام، للأسفل = للخلف، يمين/يسار = دوران جانبي.
· **العصا اليمنى** → الارتفاع & الدوران (Yaw).
  · للأعلى = صعود، للأسفل = هبوط، يمين/يسار = دوران.
· **زر 👁** — تبديل بين منظور الشخص الأول والثالث.
· **زر ⏺** — بدء/إيقاف تسجيل الفيديو (يُنزّل تلقائياً).
· **زر ↺** — إعادة الدرون لنقطة البداية.

**الحاسوب (لوحة المفاتيح):**

· **W A S D** → Pitch/Roll (العصا اليسرى)
· ↑ ↓ ← → → الارتفاع / Yaw (العصا اليمنى)
· **V** → تبديل الكاميرا
· **P** → تسجيل
· **R** → إعادة


### التشغيل

1. فُكّ ضغط ملف zip.
2. شغّل مجلد المشروع بأي خادم ملفات ثابت (ضروري لأن ES modules و import maps لا تعمل من file://):
   ```bash
   # بايثون
   python3 -m http.server 8000
   # أو Node
   npx serve .
   ```
3. افتح http://localhost:8000 على الهاتف أو الحاسوب.
4. المس الشاشة مرة واحدة لتفعيل الصوت.

### كيف يعمل

كل الأصوات تُبنى وقت التشغيل بعُقد Web Audio API:

· **محركات الدرون**: مولّذا اهتزاز (saw + square) بتفريغ بسيط → مرشّح تمرير منخفض → كسب.
  الترددات والحجم يتغيران مع الـ throttle.
· **الرياح**: مخزن ضوضاء بيضاء في حلقة → مرشّح bandpass → كسب يتغير مع السرعة.
· محيط الماء: ضوضاء بيضاء → مرشّح lowpass → كسب منخفض.
· **الاصطدام**: اندفاع ضوضاء قصير + نغمة جيبية منخفضة بظرف أُسّي.
· **نقر الأزرار**: نبضة مربعة قصيرة.

كما يُوصَّل الناقل الرئيسي بـ MediaStreamDestinationNode حتى يتضمن الفيديو المسجَّل صوت اللعبة.

### ملاحظات

· تم الاختبار مع Three.js 0.160.0 و cannon-es 0.20.0 عبر CDN (ESM).
· يُفضّل متصفح حديث (Chrome Android / Safari iOS) للحصول على أفضل أداء.
· تصدير الفيديو يستخدم MediaRecorder مع canvas.captureStream(30).
  إذا لم يدعم المتصفح VP9، يتراجع تلقائياً إلى VP8 أو MP4.

```

---

## ✅ ملاحظات التشغيل

1. **لماذا `getHeight` بدل Heightfield في Cannon؟**  
   استخدمت تصادمًا مخصصًا مع التضاريس (فحص كل إطار) لأن Heightfield في Cannon-es حساس لاصطلاحات المحاور وقد يسبب مشاكل؛ الفحص المخصص أبسط وأكثر متانة والنتيجة نفسها.

2. **الأصوات**: لا توجد ملفات `.wav` فعلية — كل شيء يُبنى وقت التشغيل بـ `OscillatorNode` و `AudioBuffer` (ضوضاء بيضاء) عبر Web Audio API. هذا يطابق طلبك "Web Audio API يجمع الأصوات" دون الحاجة لتخزين ملفات.

3. **التسجيل**: `canvas.captureStream(30)` + `MediaRecorder` + `MediaStreamAudioDestinationNode` → فيديو مع صوت، يُنزّل تلقائياً بصيغة `webm` (أو `mp4` إن كان مدعومًا).

4. **الشكل**: أضف مجلدات `assets/` الثلاثة (يمكن أن تكون فارغة). ثم ضع جميع الملفات في `DroneGame/` واضغطها في zip.

5. **الهاتف**: افتح الصفحة عبر خادم محلي أو استضفها (GitHub Pages مثلًا) لأن `importmap` لا يعمل من `file://`.