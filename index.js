      (function () {
        // everything integrated as separate file mindset, but due to output single html, I'll define fully.
        // However separate .js file concept: All logic below is pure js.
        // ********** FULL IMPLEMENTATION **********

        // DOM elements
        const countdownGrid = document.getElementById("countdownGrid");
        const progressFill = document.getElementById("progressFill");
        const progressPercentSpan = document.getElementById("progressPercent");
        const ctrlTitle = document.getElementById("ctrlTitle");
        const ctrlSubtitle = document.getElementById("ctrlSubtitle");
        const targetDateInput = document.getElementById("targetDateInput");
        const accentColorPicker = document.getElementById("accentColorPicker");
        const blurSlider = document.getElementById("blurSlider");
        const glassOpacitySlider = document.getElementById("glassOpacity");
        const particlesToggle = document.getElementById("particlesToggle");
        const unitSelector = document.getElementById("unitSelector");
        const completionMsgInput = document.getElementById("completionMsg");
        const resetBtn = document.getElementById("resetDefaultBtn");
        const celebrationOverlay =
          document.getElementById("celebrationOverlay");
        const celebMessageSpan = document.getElementById("celebMessage");
        const closeCelebBtn = document.getElementById("closeCelebBtn");

        // state
        let targetTimestamp = new Date().getTime() + 7 * 24 * 3600 * 1000; // default 7 days from now
        let animationFrameId = null;
        let lastCelebrationTriggered = false;
        let particlesActive = true;
        let particleCanvas = null;
        let particleCtx = null;
        let particlesArray = [];

        // apply dynamic CSS variables
        function applyStyles() {
          const accent = accentColorPicker.value;
          document.documentElement.style.setProperty("--accent-color", accent);
          document.documentElement.style.setProperty("--accent-glow", accent);
          const blurVal = blurSlider.value + "px";
          document.documentElement.style.setProperty("--blur-amount", blurVal);
          const glassOp = parseFloat(glassOpacitySlider.value);
          document.documentElement.style.setProperty(
            "--glass-opacity",
            glassOp,
          );
          // update progress fill color
          const fillElem = document.querySelector(".progress-fill");
          if (fillElem) fillElem.style.background = accent;
          // update separator color
          const separators = document.querySelectorAll(".separator-wrapper");
          separators.forEach((sep) => (sep.style.color = accent));
        }

        // update title/subtitle
        function updateTexts() {
          document.getElementById("mainTitle").innerText =
            ctrlTitle.value || "Countdown";
          document.getElementById("subtitleText").innerText =
            ctrlSubtitle.value || "Event";
        }

        // Flip digit simulation with spring-like feel (quick scale + revert)
        function animateFlip(element) {
          if (!element) return;
          element.style.transform = "scaleY(0.92)";
          element.style.transition =
            "transform 0.08s cubic-bezier(0.2, 1.3, 0.4, 1)";
          setTimeout(() => {
            element.style.transform = "scaleY(1)";
          }, 80);
          setTimeout(() => {
            element.style.transition = "";
          }, 150);
        }

        // update timer UI with flip physics
        function updateTimerDisplay() {
          const now = Date.now();
          let remaining = targetTimestamp - now;
          let isFinished = remaining <= 0;

          if (isFinished && !lastCelebrationTriggered) {
            lastCelebrationTriggered = true;
            const customMsg =
              completionMsgInput.value.trim() || "✨ COUNTDOWN FINISHED ✨";
            celebMessageSpan.innerText = customMsg;
            celebrationOverlay.classList.add("active");
          } else if (!isFinished) {
            lastCelebrationTriggered = false;
          }

          if (isFinished) remaining = 0;

          const totalSeconds = Math.floor(remaining / 1000);
          const days = Math.floor(totalSeconds / 86400);
          const hours = Math.floor((totalSeconds % 86400) / 3600);
          const minutes = Math.floor((totalSeconds % 3600) / 60);
          const seconds = totalSeconds % 60;

          // initial total duration for progress (based on original target vs start? we compute max duration from start reference)
          // we need initial target set: we store initialTargetDuration = targetTimestamp - initialTimestamp but simpler: use percentage from now to end?
          // elapsed progress: (1 - remaining / totalDuration) but total duration dynamic? Let's define the start timestamp as when countdown first set.
          // Better: we keep a stored startReference: at each setTarget we store originalFullDuration.
          if (!window._initialFullDuration && targetTimestamp) {
            window._initialFullDuration = Math.max(
              targetTimestamp - Date.now(),
              1,
            );
            window._originTimestamp = targetTimestamp;
          }
          if (window._originTimestamp !== targetTimestamp) {
            window._originTimestamp = targetTimestamp;
            window._initialFullDuration = Math.max(
              targetTimestamp - Date.now(),
              1,
            );
          }
          let totalDuration = window._initialFullDuration || 1;
          let elapsedRaw = Math.max(0, totalDuration - remaining);
          let percentage = Math.min(100, (elapsedRaw / totalDuration) * 100);
          if (isFinished) percentage = 100;
          progressFill.style.width = `${percentage}%`;
          progressPercentSpan.innerText = `${Math.floor(percentage)}%`;

          // visible units filter
          const visibleMode = unitSelector.value;
          let units = [];
          if (visibleMode === "all" || visibleMode === "dhms") {
            units = [
              { label: "DAYS", value: days, key: "days" },
              { label: "HOURS", value: hours, key: "hours" },
              { label: "MINUTES", value: minutes, key: "minutes" },
              { label: "SECONDS", value: seconds, key: "seconds" },
            ];
          } else {
            units = [];
          }

          // rebuild grid with animation checks
          const oldDigits = {};
          const currentBlocks = document.querySelectorAll(".digit-block");
          currentBlocks.forEach((block) => {
            const key = block.getAttribute("data-unit");
            const valDiv = block.querySelector(".flip-digit");
            if (valDiv) oldDigits[key] = valDiv.innerText;
          });

          let html = "";
          units.forEach((unit, idx) => {
            const strVal = unit.value.toString().padStart(2, "0");
            html += `<div class="digit-block" data-unit="${unit.key}">
                            <div class="flip-digit">${strVal}</div>
                            <div class="digit-label">${unit.label}</div>
                         </div>`;
            if (idx < units.length - 1) {
              html += `<div class="separator-wrapper">:</div>`;
            }
          });
          countdownGrid.innerHTML = html;

          // re-attach flip spring physics if digit changed
          const newBlocks = document.querySelectorAll(".digit-block");
          newBlocks.forEach((block) => {
            const key = block.getAttribute("data-unit");
            const digitDiv = block.querySelector(".flip-digit");
            const newValue = digitDiv.innerText;
            if (oldDigits[key] && oldDigits[key] !== newValue) {
              animateFlip(digitDiv);
            }
          });

          // add pulsing separators color sync
          document.querySelectorAll(".separator-wrapper").forEach((sep) => {
            sep.style.color = accentColorPicker.value;
            sep.style.animation = "pulseDot 1.2s infinite ease";
          });
        }

        // main render loop
        function renderLoop() {
          updateTimerDisplay();
          animationFrameId = requestAnimationFrame(renderLoop);
        }

        // Particle system: floating ambient particles with randomized motion
        function initParticles() {
          particleCanvas = document.getElementById("particles-canvas");
          if (!particleCanvas) return;
          particleCtx = particleCanvas.getContext("2d");
          function resizeCanvas() {
            particleCanvas.width = window.innerWidth;
            particleCanvas.height = window.innerHeight;
          }
          window.addEventListener("resize", resizeCanvas);
          resizeCanvas();

          const PARTICLE_COUNT = 90;
          particlesArray = [];
          for (let i = 0; i < PARTICLE_COUNT; i++) {
            particlesArray.push({
              x: Math.random() * particleCanvas.width,
              y: Math.random() * particleCanvas.height,
              radius: Math.random() * 3 + 1,
              vx: (Math.random() - 0.5) * 0.4,
              vy: (Math.random() - 0.5) * 0.3 + 0.1,
              alpha: Math.random() * 0.5 + 0.2,
              color: `hsl(${Math.random() * 60 + 280}, 70%, 65%)`,
            });
          }

          function drawParticles() {
            if (!particleCtx || !particlesToggle.checked) {
              if (particleCtx)
                particleCtx.clearRect(
                  0,
                  0,
                  particleCanvas.width,
                  particleCanvas.height,
                );
              return;
            }
            particleCtx.clearRect(
              0,
              0,
              particleCanvas.width,
              particleCanvas.height,
            );
            for (let p of particlesArray) {
              particleCtx.beginPath();
              particleCtx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
              particleCtx.fillStyle = p.color;
              particleCtx.globalAlpha = p.alpha * 0.7;
              particleCtx.fill();
              // update random motion
              p.x += p.vx;
              p.y += p.vy;
              if (p.x < -20) p.x = particleCanvas.width + 10;
              if (p.x > particleCanvas.width + 20) p.x = -10;
              if (p.y < -20) p.y = particleCanvas.height + 10;
              if (p.y > particleCanvas.height + 20) p.y = -10;
              // slight random drift change
              if (Math.random() < 0.02) {
                p.vx += (Math.random() - 0.5) * 0.1;
                p.vy += (Math.random() - 0.5) * 0.05;
                p.vx = Math.min(Math.max(p.vx, -0.8), 0.8);
                p.vy = Math.min(Math.max(p.vy, -0.6), 0.6);
              }
            }
            requestAnimationFrame(() => drawParticles());
          }
          drawParticles();
        }

        // set new target date
        function setTargetDateFromInput() {
          let dateVal = targetDateInput.value;
          if (dateVal) {
            let newDate = new Date(dateVal);
            if (!isNaN(newDate.getTime())) {
              targetTimestamp = newDate.getTime();
              window._originTimestamp = targetTimestamp;
              window._initialFullDuration = Math.max(
                targetTimestamp - Date.now(),
                1,
              );
              lastCelebrationTriggered = false;
              if (celebrationOverlay.classList.contains("active"))
                celebrationOverlay.classList.remove("active");
            }
          } else {
            // default: 3 days from now
            let def = new Date();
            def.setDate(def.getDate() + 3);
            targetTimestamp = def.getTime();
            targetDateInput.value = def.toISOString().slice(0, 16);
            window._originTimestamp = targetTimestamp;
            window._initialFullDuration = Math.max(
              targetTimestamp - Date.now(),
              1,
            );
          }
        }

        function resetDefaults() {
          ctrlTitle.value = "✨ LUMINA COUNTDOWN ✨";
          ctrlSubtitle.value = "Moments until magic";
          let future = new Date();
          future.setDate(future.getDate() + 5);
          targetDateInput.value = future.toISOString().slice(0, 16);
          accentColorPicker.value = "#ff6f91";
          blurSlider.value = "12";
          glassOpacitySlider.value = "0.65";
          particlesToggle.checked = true;
          unitSelector.value = "all";
          completionMsgInput.value = "✨ TIME'S HERE! ✨";
          setTargetDateFromInput();
          applyStyles();
          updateTexts();
          if (celebrationOverlay.classList.contains("active"))
            celebrationOverlay.classList.remove("active");
          lastCelebrationTriggered = false;
        }

        // event listeners
        ctrlTitle.addEventListener("input", updateTexts);
        ctrlSubtitle.addEventListener("input", updateTexts);
        targetDateInput.addEventListener("change", () => {
          setTargetDateFromInput();
        });
        accentColorPicker.addEventListener("input", applyStyles);
        blurSlider.addEventListener("input", applyStyles);
        glassOpacitySlider.addEventListener("input", applyStyles);
        unitSelector.addEventListener("change", () => updateTimerDisplay());
        completionMsgInput.addEventListener("input", () => {});
        resetBtn.addEventListener("click", resetDefaults);
        closeCelebBtn.addEventListener("click", () => {
          celebrationOverlay.classList.remove("active");
        });
        particlesToggle.addEventListener("change", () => {
          if (particlesToggle.checked && particleCtx) {
            // no restart needed just draw resumes
          } else {
            if (particleCtx)
              particleCtx.clearRect(
                0,
                0,
                particleCanvas.width,
                particleCanvas.height,
              );
          }
        });

        // initialization
        function init() {
          let defaultDate = new Date();
          defaultDate.setDate(defaultDate.getDate() + 7);
          targetDateInput.value = defaultDate.toISOString().slice(0, 16);
          setTargetDateFromInput();
          applyStyles();
          updateTexts();
          initParticles();
          renderLoop();
        }

        init();
      })();
    