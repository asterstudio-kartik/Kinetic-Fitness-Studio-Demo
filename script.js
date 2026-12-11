
    (function () {
      'use strict';

      /* --- Utility: Toast Notification --- */
      var toastEl = document.getElementById('toast');
      var toastTimer = null;
      function showToast(msg) {
        if (!toastEl) return;
        toastEl.textContent = msg;
        toastEl.classList.add('is-shown');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
          toastEl.classList.remove('is-shown');
        }, 3000);
      }

      /* --- Utility: Safe localStorage --- */
      function loadState(key, fallback) {
        try {
          var raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        } catch (e) { return fallback; }
      }
      function saveState(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
      }

      /* --- 1. Mobile Nav & Scroll Reveal --- */
      var menuBtn = document.getElementById('menuBtn');
      var mobileDrawer = document.getElementById('mobileDrawer');
      if (menuBtn && mobileDrawer) {
        menuBtn.addEventListener('click', function () {
          var open = mobileDrawer.classList.toggle('is-open');
          menuBtn.setAttribute('aria-expanded', String(open));
        });
        mobileDrawer.querySelectorAll('a').forEach(function (a) {
          a.addEventListener('click', function () {
            mobileDrawer.classList.remove('is-open');
            menuBtn.setAttribute('aria-expanded', 'false');
          });
        });
      }

      if ('IntersectionObserver' in window) {
        var obs = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        }, { threshold: 0.12 });
        document.querySelectorAll('.reveal').forEach(function (el) { obs.observe(el); });
      } else {
        document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-visible'); });
      }

      /* --- 2. Attendance Heatmap & Streak Engine --- */
      var defaultDays = [
        true, true, false, true, true, true, false,
        true, true, true, true, false, true, true,
        true, true, true, true, true, true, false
      ]; // Index 20 is Today
      var attendance = loadState('kinetic_attendance_v1', defaultDays);

      var heatmapGrid = document.getElementById('heatmapGrid');
      var streakDisplay = document.getElementById('streakDisplay');
      var heroStreakNum = document.getElementById('heroStreakNum');
      var heroConsistencyPct = document.getElementById('heroConsistencyPct');
      var heroRingCircle = document.getElementById('heroRingCircle');
      var attendanceSummary = document.getElementById('attendanceSummary');
      var consistencyPctText = document.getElementById('consistencyPctText');
      var consistencyBar = document.getElementById('consistencyBar');

      function computeStreak(arr) {
        var streak = 0;
        var idx = arr.length - 1;
        // If today isn't checked yet, count consecutive days ending yesterday
        if (!arr[idx]) idx--;
        while (idx >= 0 && arr[idx]) {
          streak++;
          idx--;
        }
        return streak;
      }

      function findPhotoForDay(dayIdx) {
        if (typeof savedPhotos === 'undefined' || !Array.isArray(savedPhotos)) return null;
        return savedPhotos.find(function (p) { return p.dayIndex === dayIdx; }) || null;
      }

      function renderAttendance() {
        if (!heatmapGrid) return;
        heatmapGrid.innerHTML = '';
        var completed = 0;

        attendance.forEach(function (done, i) {
          if (done) completed++;
          var photo = findPhotoForDay(i);
          var cell = document.createElement('button');
          cell.type = 'button';
          cell.className = 'heat-cell' + (done ? ' is-done' : '') + (photo ? ' has-photo' : '') + (i === attendance.length - 1 ? ' is-today' : '');
          cell.setAttribute('aria-pressed', String(done));
          cell.setAttribute('aria-label', 'Day ' + (i + 1) + (photo ? ' with progress photo — tap to view' : (done ? ' completed' : ' rest day')));

          if (photo) {
            var img = document.createElement('img');
            img.className = 'heat-cell-thumb';
            img.src = photo.dataUrl;
            img.alt = 'Day ' + (i + 1) + ' progress pic';
            cell.appendChild(img);
          }
          var daySpan = document.createElement('span');
          daySpan.className = 'heat-cell-day';
          daySpan.textContent = i === attendance.length - 1 ? 'NOW' : String(i + 1);
          cell.appendChild(daySpan);

          cell.addEventListener('click', function () {
            if (photo && typeof openPhotoLightbox === 'function') {
              openPhotoLightbox(i);
            } else {
              attendance[i] = !attendance[i];
              saveState('kinetic_attendance_v1', attendance);
              renderAttendance();
            }
          });
          heatmapGrid.appendChild(cell);
        });

        var streak = computeStreak(attendance);
        var pct = Math.round((completed / attendance.length) * 100);

        if (streakDisplay) streakDisplay.textContent = String(streak);
        if (heroStreakNum) heroStreakNum.textContent = String(streak);
        if (heroConsistencyPct) heroConsistencyPct.textContent = pct + '%';
        if (attendanceSummary) attendanceSummary.textContent = completed + ' / ' + attendance.length + ' sessions';
        if (consistencyPctText) consistencyPctText.textContent = pct + '%';
        if (consistencyBar) consistencyBar.style.width = pct + '%';
        if (heroRingCircle) {
          var offset = 314 - (314 * pct) / 100;
          heroRingCircle.style.strokeDashoffset = String(Math.round(offset));
        }
      }

      function checkInToday() {
        var todayIdx = attendance.length - 1;
        if (attendance[todayIdx]) {
          showToast('You already checked in today! Streak is safe.');
          return;
        }
        attendance[todayIdx] = true;
        saveState('kinetic_attendance_v1', attendance);
        renderAttendance();
        showToast('Session logged! Your streak just leveled up.');
      }

      var checkInTodayBtn = document.getElementById('checkInTodayBtn');
      var heroCheckInBtn = document.getElementById('heroCheckInBtn');
      if (checkInTodayBtn) checkInTodayBtn.addEventListener('click', checkInToday);
      if (heroCheckInBtn) heroCheckInBtn.addEventListener('click', checkInToday);
      renderAttendance();

      /* --- 3. Personal Improvement / PR Tracker --- */
      var prs = loadState('kinetic_prs_v1', {
        squat: { label: 'Barbell Squat', unit: 'kg', start: 70, current: 95, goal: 120 },
        bench: { label: 'Bench Press', unit: 'kg', start: 50, current: 72.5, goal: 90 },
        run:   { label: '5K Run Time', unit: 'mins', start: 32, current: 25.5, goal: 22, lowerIsBetter: true }
      });

      var prList = document.getElementById('prList');
      function renderPRs() {
        if (!prList) return;
        prList.innerHTML = '';
        Object.keys(prs).forEach(function (key) {
          var item = prs[key];
          var diff = item.lowerIsBetter
            ? (item.start - item.current).toFixed(1)
            : (item.current - item.start).toFixed(1);
          var pct = item.lowerIsBetter
            ? Math.min(100, Math.max(8, Math.round(((item.start - item.current) / (item.start - item.goal)) * 100)))
            : Math.min(100, Math.max(8, Math.round((item.current / item.goal) * 100)));

          var div = document.createElement('div');
          div.className = 'pr-item';
          div.innerHTML =
            '<div class="pr-top">' +
              '<strong>' + item.label + ': ' + item.current + ' ' + item.unit + '</strong>' +
              '<span class="pr-delta">' + (Number(diff) >= 0 ? '+' : '') + diff + ' ' + item.unit + ' improved</span>' +
            '</div>' +
            '<div style="display:flex; justify-content:space-between; font-size:0.76rem; color:var(--text-muted);">' +
              '<span>Start: ' + item.start + ' ' + item.unit + '</span>' +
              '<span>Target: ' + item.goal + ' ' + item.unit + '</span>' +
            '</div>' +
            '<div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:' + pct + '%;"></div></div>';
          prList.appendChild(div);
        });
      }

      var prForm = document.getElementById('prForm');
      if (prForm) {
        prForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var key = document.getElementById('prExercise').value;
          var val = parseFloat(document.getElementById('prValue').value);
          if (!val || val <= 0 || !prs[key]) return;
          prs[key].current = val;
          saveState('kinetic_prs_v1', prs);
          renderPRs();
          document.getElementById('prValue').value = '';
          showToast('New ' + prs[key].label + ' logged: ' + val + ' ' + prs[key].unit);
        });
      }
      renderPRs();

      /* --- 4. Free Diet Plan Generator --- */
      var dietState = { goal: 'recomp', pref: 'balanced', weight: 72 };
      var mealTemplates = {
        balanced: {
          cut: [
            { time: 'Breakfast', name: '3 Egg-White + 1 Whole Egg Omelette, Spinach & 1 Sourdough Toast', kcal: '360 kcal' },
            { time: 'Lunch', name: 'Grilled Herb Chicken Bowl, Quinoa, Cucumber & Lemon Dressing', kcal: '520 kcal' },
            { time: 'Pre-Workout', name: 'Greek Yogurt + Berries + Black Coffee', kcal: '210 kcal' },
            { time: 'Dinner', name: 'Baked Salmon, Roasted Broccoli & Sweet Potato Mash', kcal: '540 kcal' }
          ],
          recomp: [
            { time: 'Breakfast', name: 'Protein Oats with Whey, Chia Seeds, Banana & Almond Butter', kcal: '520 kcal' },
            { time: 'Lunch', name: 'Lean Chicken Burrito Bowl with Brown Rice, Black Beans & Avocado', kcal: '680 kcal' },
            { time: 'Post-Workout', name: 'Whey Isolate Shake + 1 Apple & Handful of Almonds', kcal: '310 kcal' },
            { time: 'Dinner', name: 'Seared Turkey or Fish Fillet, Jasmine Rice & Stir-Fry Greens', kcal: '690 kcal' }
          ],
          endurance: [
            { time: 'Breakfast', name: '2 Whole Eggs, Avocado Toast, Fruit Bowl & Honey Drizzle', kcal: '590 kcal' },
            { time: 'Lunch', name: 'Grilled Chicken Pesto Pasta with Cherry Tomatoes & Arugula', kcal: '760 kcal' },
            { time: 'Pre-Training', name: 'Banana, Rice Cakes with Peanut Butter & Electrolyte Mix', kcal: '340 kcal' },
            { time: 'Dinner', name: 'Teriyaki Salmon, Steamed Rice, Edamame & Sesame Greens', kcal: '740 kcal' }
          ]
        },
        veg: {
          cut: [
            { time: 'Breakfast', name: 'Moong Dal Chilla with Low-Fat Paneer & Mint Chutney', kcal: '370 kcal' },
            { time: 'Lunch', name: 'Grilled Tofu & Chickpea Quinoa Salad with Tahini Drizzle', kcal: '510 kcal' },
            { time: 'Pre-Workout', name: 'Skyr / Greek Yogurt Bowl with Flaxseeds & Berries', kcal: '220 kcal' },
            { time: 'Dinner', name: 'Soya Chunk & Stir-Fry Vegetable Bowl with Brown Rice', kcal: '520 kcal' }
          ],
          recomp: [
            { time: 'Breakfast', name: 'High-Protein Overnight Oats with Plant/Whey Protein & Walnuts', kcal: '530 kcal' },
            { time: 'Lunch', name: 'Tandoori Paneer Bowl, Basmati Rice, Lentil Dal & Kachumber', kcal: '690 kcal' },
            { time: 'Post-Workout', name: 'Protein Smoothie with Banana, Peanut Butter & Oat Milk', kcal: '330 kcal' },
            { time: 'Dinner', name: 'Tofu & Edamame Power Stir-Fry with Soba Noodles', kcal: '670 kcal' }
          ],
          endurance: [
            { time: 'Breakfast', name: '3-Grain Porridge, Hemp Seeds, Dates & Greek Yogurt', kcal: '580 kcal' },
            { time: 'Lunch', name: 'Chickpea & Roasted Paneer Wrap + Sweet Potato Wedges', kcal: '750 kcal' },
            { time: 'Pre-Training', name: 'Peanut Butter Banana Toast + Hydration Electrolytes', kcal: '350 kcal' },
            { time: 'Dinner', name: 'Lentil Bolognese Whole-Wheat Pasta with Nutritional Yeast', kcal: '740 kcal' }
          ]
        }
      };

      function renderDiet() {
        var w = dietState.weight;
        var mult = dietState.goal === 'cut' ? 27 : (dietState.goal === 'endurance' ? 37 : 33);
        var cals = Math.round((w * mult) / 10) * 10;
        var protein = Math.round(w * (dietState.goal === 'cut' ? 2.1 : 2.0));
        var fats = Math.round(w * 0.9);
        var carbs = Math.max(80, Math.round((cals - protein * 4 - fats * 9) / 4));
        var water = (w * 0.042).toFixed(1);

        var titles = { cut: 'Fat Loss Blueprint', recomp: 'Lean Muscle Blueprint', endurance: 'Athletic Endurance Blueprint' };
        document.getElementById('dietPlanTitle').textContent = titles[dietState.goal];
        document.getElementById('waterTarget').textContent = water + 'L Water / Day';
        document.getElementById('calVal').textContent = cals.toLocaleString();
        document.getElementById('proVal').textContent = protein + 'g';
        document.getElementById('carbVal').textContent = carbs + 'g';
        document.getElementById('fatVal').textContent = fats + 'g';

        var list = document.getElementById('mealList');
        list.innerHTML = '';
        mealTemplates[dietState.pref][dietState.goal].forEach(function (meal) {
          var li = document.createElement('li');
          li.innerHTML =
            '<div><div class="meal-time">' + meal.time + '</div><div style="font-size:0.92rem;">' + meal.name + '</div></div>' +
            '<strong style="font-size:0.84rem; color:var(--text-secondary);">' + meal.kcal + '</strong>';
          list.appendChild(li);
        });
      }

      document.querySelectorAll('#goalChips .chip').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('#goalChips .chip').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
          btn.setAttribute('aria-pressed', 'true');
          dietState.goal = btn.dataset.goal;
          renderDiet();
        });
      });
      document.querySelectorAll('#prefChips .chip').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('#prefChips .chip').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
          btn.setAttribute('aria-pressed', 'true');
          dietState.pref = btn.dataset.pref;
          renderDiet();
        });
      });
      var weightSlider = document.getElementById('weightSlider');
      if (weightSlider) {
        weightSlider.addEventListener('input', function (e) {
          dietState.weight = Number(e.target.value);
          document.getElementById('weightVal').textContent = dietState.weight + ' kg';
          renderDiet();
        });
      }
      renderDiet();

      /* --- 5. Training Guides & Built-in Rest Timer --- */
      var guides = [
        { cat: 'strength', title: 'Foundational Lower-Body Power', meta: '45 mins • 4 Sets x 6–8 Reps', cues: ['Brace core 360° before descending on squats.', 'Drive knees out over mid-foot with controlled 3s tempo.', 'Rest 90–120s between heavy compound sets.'] },
        { cat: 'hiit', title: 'Metabolic Finisher Circuit', meta: '20 mins • 40s Work / 20s Rest', cues: ['Alternate kettlebell swings, ski-erg sprints, and sled pushes.', 'Maintain nasal breathing during the 20s transitions.', 'Track total rounds weekly to measure conditioning gains.'] },
        { cat: 'mobility', title: 'Desk-to-Barbell Mobility Flow', meta: '15 mins • Daily Warm-Up', cues: ['Open thoracic spine with 10 slow book-openers per side.', '90/90 hip switches to unlock deep squat mechanics.', 'Band pull-aparts to prime shoulder stability.'] }
      ];

      var guidesGrid = document.getElementById('guidesGrid');
      function renderGuides(filter) {
        if (!guidesGrid) return;
        guidesGrid.innerHTML = '';
        guides.filter(function (g) { return filter === 'all' || g.cat === filter; }).forEach(function (g) {
          var card = document.createElement('article');
          card.className = 'guide-card';
          card.innerHTML =
            '<div class="guide-meta"><span class="guide-badge">' + g.cat.toUpperCase() + '</span><span>' + g.meta + '</span></div>' +
            '<h3>' + g.title + '</h3>' +
            '<ul class="guide-cues">' + g.cues.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ul>';
          guidesGrid.appendChild(card);
        });
      }

      document.querySelectorAll('#guideFilters .chip').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('#guideFilters .chip').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
          btn.setAttribute('aria-pressed', 'true');
          renderGuides(btn.dataset.filter);
        });
      });
      renderGuides('all');

      // Rest Timer
      var timerSeconds = 60;
      var timerInterval = null;
      var timerDisplay = document.getElementById('timerDisplay');
      var timerStartBtn = document.getElementById('timerStartBtn');
      var timerResetBtn = document.getElementById('timerResetBtn');

      function updateTimerUI() {
        var mins = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
        var secs = String(timerSeconds % 60).padStart(2, '0');
        if (timerDisplay) timerDisplay.textContent = mins + ':' + secs;
      }
      if (timerStartBtn) {
        timerStartBtn.addEventListener('click', function () {
          if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
            timerStartBtn.textContent = 'Resume';
            return;
          }
          if (timerSeconds <= 0) timerSeconds = 60;
          timerStartBtn.textContent = 'Pause';
          timerInterval = setInterval(function () {
            timerSeconds--;
            updateTimerUI();
            if (timerSeconds <= 0) {
              clearInterval(timerInterval);
              timerInterval = null;
              timerStartBtn.textContent = 'Start 60s';
              showToast('Rest complete — time for your next set!');
            }
          }, 1000);
        });
      }
      if (timerResetBtn) {
        timerResetBtn.addEventListener('click', function () {
          clearInterval(timerInterval);
          timerInterval = null;
          timerSeconds = 60;
          updateTimerUI();
          if (timerStartBtn) timerStartBtn.textContent = 'Start 60s';
        });
      }

      /* --- 6. Owner-Only Access Control & Member Code Vault --- */
      var ownerCodes = loadState('kinetic_codes_v1', [
        { code: 'KNT-2026', member: 'Demo Active Member', active: true },
        { code: 'KNT-8841', member: 'Priya Deshmukh', active: true }
      ]);

      var ownerPanel = document.getElementById('ownerPanel');
      var ownerModeBtn = document.getElementById('ownerModeBtn');
      var ownerModeLabel = document.getElementById('ownerModeLabel');
      var ownerModal = document.getElementById('ownerModal');
      var ownerPinForm = document.getElementById('ownerPinForm');
      var ownerPinInput = document.getElementById('ownerPinInput');
      var pinError = document.getElementById('pinError');
      var closeModalBtn = document.getElementById('closeModalBtn');
      var lockOwnerBtn = document.getElementById('lockOwnerBtn');
      var isOwnerUnlocked = false;

      function renderOwnerCodes() {
        var list = document.getElementById('ownerCodesList');
        if (!list) return;
        list.innerHTML = '';
        ownerCodes.forEach(function (entry, idx) {
          var row = document.createElement('div');
          row.className = 'member-row';
          row.innerHTML =
            '<div><strong style="color:var(--accent-volt); letter-spacing:0.06em;">' + entry.code + '</strong>' +
            '<div style="font-size:0.78rem; color:var(--text-muted);">' + entry.member + '</div></div>' +
            '<button type="button" class="btn btn--ghost btn--sm">' + (entry.active ? 'Revoke' : 'Reactivate') + '</button>';
          row.querySelector('button').addEventListener('click', function () {
            ownerCodes[idx].active = !ownerCodes[idx].active;
            saveState('kinetic_codes_v1', ownerCodes);
            renderOwnerCodes();
            showToast(entry.code + (ownerCodes[idx].active ? ' reactivated.' : ' revoked.'));
          });
          list.appendChild(row);
        });
      }

      function setOwnerMode(unlocked) {
        isOwnerUnlocked = unlocked;
        if (ownerPanel) ownerPanel.classList.toggle('is-unlocked', unlocked);
        if (ownerModeBtn) ownerModeBtn.classList.toggle('is-unlocked', unlocked);
        if (ownerModeLabel) ownerModeLabel.textContent = unlocked ? 'Owner Active' : 'Owner Mode';
        if (unlocked) {
          renderOwnerCodes();
          ownerPanel.scrollIntoView({ behavior: 'smooth' });
        }
      }

      if (ownerModeBtn) {
        ownerModeBtn.addEventListener('click', function () {
          if (isOwnerUnlocked) {
            ownerPanel.scrollIntoView({ behavior: 'smooth' });
          } else if (ownerModal) {
            ownerModal.classList.add('is-open');
            pinError.style.display = 'none';
            ownerPinInput.value = '';
            ownerPinInput.focus();
          }
        });
      }
      if (closeModalBtn) {
        closeModalBtn.addEventListener('click', function () { ownerModal.classList.remove('is-open'); });
      }
      if (lockOwnerBtn) {
        lockOwnerBtn.addEventListener('click', function () {
          setOwnerMode(false);
          showToast('Owner Mode locked.');
        });
      }
      if (ownerPinForm) {
        ownerPinForm.addEventListener('submit', function (e) {
          e.preventDefault();
          if (ownerPinInput.value.trim() === '2026') {
            ownerModal.classList.remove('is-open');
            setOwnerMode(true);
            showToast('Welcome back, Studio Owner.');
          } else {
            pinError.style.display = 'block';
          }
        });
      }

      var generateCodeBtn = document.getElementById('generateCodeBtn');
      if (generateCodeBtn) {
        generateCodeBtn.addEventListener('click', function () {
          var nameInput = document.getElementById('newMemberName');
          var member = (nameInput.value || '').trim() || 'New Studio Member';
          var newCode = 'KNT-' + Math.floor(1000 + Math.random() * 9000);
          ownerCodes.unshift({ code: newCode, member: member, active: true });
          saveState('kinetic_codes_v1', ownerCodes);
          renderOwnerCodes();
          nameInput.value = '';
          showToast('Issued exclusive code ' + newCode + ' for ' + member);
        });
      }

      var publishBroadcastBtn = document.getElementById('publishBroadcastBtn');
      if (publishBroadcastBtn) {
        publishBroadcastBtn.addEventListener('click', function () {
          var text = (document.getElementById('broadcastInput').value || '').trim();
          if (!text) return;
          document.getElementById('liveBroadcastText').textContent = text;
          showToast('Studio weekly plan broadcast updated!');
        });
      }

      document.querySelectorAll('.nudge-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          showToast('Streak motivation nudge queued for ' + btn.dataset.member + '!');
        });
      });

      // Member Exclusive Plan Unlock
      var unlockCodeForm = document.getElementById('unlockCodeForm');
      if (unlockCodeForm) {
        unlockCodeForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var entered = (document.getElementById('memberCodeInput').value || '').trim().toUpperCase();
          var match = ownerCodes.find(function (c) { return c.code === entered && c.active; });
          var box = document.getElementById('exclusiveContent');
          if (match) {
            document.getElementById('unlockedMemberLabel').textContent = 'Assigned to: ' + match.member + ' (' + match.code + ')';
            box.style.display = 'block';
            showToast('Exclusive 8-Week Studio Plan unlocked!');
          } else {
            box.style.display = 'none';
            showToast('Invalid or revoked code. Ask the studio owner for an active code.');
          }
        });
      }

      /* --- 7. Free Trial Booking Form --- */
      var trialForm = document.getElementById('trialForm');
      if (trialForm) {
        trialForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var name = (document.getElementById('trialName').value || '').trim();
          var phone = (document.getElementById('trialPhone').value || '').trim();
          var goal = document.getElementById('trialGoal').value;
          if (!name || !phone) {
            showToast('Please enter your name and phone number.');
            return;
          }
          document.getElementById('trialConfirmText').textContent =
            'See you on the floor, ' + name + '! We reserved your ' + goal + ' trial pass and will message ' + phone + ' with class times.';
          document.getElementById('trialConfirm').style.display = 'block';
          trialForm.reset();
        });
      }

      /* --- 8. Creative Animations: Scroll Progress, Card Spotlight & Confetti --- */
      var scrollProgress = document.getElementById('scrollProgress');
      window.addEventListener('scroll', function () {
        if (!scrollProgress) return;
        var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        var pct = maxScroll > 0 ? (window.scrollY / maxScroll) * 100 : 0;
        scrollProgress.style.width = Math.min(100, Math.max(0, pct)) + '%';
      }, { passive: true });

      document.querySelectorAll('.panel').forEach(function (card) {
        card.addEventListener('mousemove', function (e) {
          var rect = card.getBoundingClientRect();
          card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
          card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
        });
      });

      function fireConfetti(x, y) {
        var colors = ['#D4FF3F', '#FF6B35', '#38BDF8', '#FFFFFF'];
        for (var i = 0; i < 20; i++) {
          var bit = document.createElement('span');
          bit.className = 'confetti-bit';
          bit.style.left = x + 'px';
          bit.style.top = y + 'px';
          bit.style.background = colors[i % colors.length];
          var angle = (Math.PI * 2 * i) / 20;
          var dist = 55 + Math.random() * 85;
          bit.style.setProperty('--dx', Math.round(Math.cos(angle) * dist) + 'px');
          bit.style.setProperty('--dy', Math.round(Math.sin(angle) * dist - 30) + 'px');
          document.body.appendChild(bit);
          (function (el) { setTimeout(function () { el.remove(); }, 1150); })(bit);
        }
      }

      if (checkInTodayBtn) {
        checkInTodayBtn.addEventListener('click', function (e) { fireConfetti(e.clientX || window.innerWidth / 2, e.clientY || 220); });
      }
      if (heroCheckInBtn) {
        heroCheckInBtn.addEventListener('click', function (e) { fireConfetti(e.clientX || window.innerWidth / 2, e.clientY || 220); });
      }

      /* --- 9. Pantry-to-Plate Custom Dish Builder --- */
      var ingredientGrid = document.getElementById('ingredientGrid');
      var selectedIngCount = document.getElementById('selectedIngCount');
      var customIngInput = document.getElementById('customIngInput');
      var addIngBtn = document.getElementById('addIngBtn');
      var buildDishBtn = document.getElementById('buildDishBtn');
      var dishTitle = document.getElementById('dishTitle');
      var dishMeta = document.getElementById('dishMeta');
      var dishSteps = document.getElementById('dishSteps');

      function getSelectedIngredients() {
        var arr = [];
        document.querySelectorAll('#ingredientGrid .ing-chip[aria-pressed="true"]').forEach(function (b) {
          arr.push(b.dataset.ing);
        });
        return arr;
      }

      function updateIngCount() {
        var list = getSelectedIngredients();
        if (selectedIngCount) {
          selectedIngCount.textContent = list.length + (list.length === 1 ? ' ingredient selected' : ' ingredients selected');
        }
      }

      function bindIngChip(btn) {
        btn.addEventListener('click', function () {
          var next = btn.getAttribute('aria-pressed') !== 'true';
          btn.setAttribute('aria-pressed', String(next));
          updateIngCount();
        });
      }
      document.querySelectorAll('#ingredientGrid .ing-chip').forEach(bindIngChip);

      if (addIngBtn && customIngInput && ingredientGrid) {
        addIngBtn.addEventListener('click', function () {
          var val = (customIngInput.value || '').trim();
          if (!val) return;
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ing-chip';
          btn.dataset.ing = val;
          btn.textContent = val;
          btn.setAttribute('aria-pressed', 'true');
          bindIngChip(btn);
          ingredientGrid.appendChild(btn);
          customIngInput.value = '';
          updateIngCount();
          generateCustomDish();
        });
      }

      function generateCustomDish() {
        var items = getSelectedIngredients();
        if (items.length === 0) {
          dishTitle.textContent = 'Select at least 1 ingredient above';
          dishMeta.textContent = 'Waiting for kitchen items';
          dishSteps.innerHTML = '<li>Tap 2–5 ingredients you have right now, then click Build Custom Dish Plan.</li>';
          return;
        }
        var lower = items.map(function (s) { return s.toLowerCase(); });
        var has = function (k) { return lower.some(function (x) { return x.indexOf(k) !== -1; }); };

        var title = '';
        var meta = '';
        var steps = [];

        if (has('oats') && (has('banana') || has('peanut') || has('whey') || has('yogurt'))) {
          title = has('eggs') ? 'High-Protein Banana Oat Power Pancakes' : 'Overnight Muscle-Recovery Power Bowl';
          meta = '10–12 mins • ~36g Protein • 490 kcal';
          steps = [
            'Combine ' + items.join(', ') + ' in a mixing bowl with a splash of water or milk.',
            has('eggs') ? 'Whisk until smooth and cook 2 mins per side on a lightly oiled non-stick pan.' : 'Stir until creamy and chill for 15 mins (or microwave oats 2 mins for a warm bowl).',
            'Top with remaining fruit or nut butter and serve 45–60 mins before or after training.'
          ];
        } else if (has('chicken') || has('paneer') || has('tofu') || has('chickpeas')) {
          var mainPro = has('chicken') ? 'Herb Chicken' : (has('paneer') ? 'Spiced Paneer' : (has('tofu') ? 'Crispy Tofu' : 'Roasted Chickpea'));
          title = 'Kinetic ' + mainPro + ' Macro Skillet Bowl';
          meta = '15 mins • ~42g Protein • 540 kcal';
          steps = [
            'Cube and sear ' + mainPro + ' on medium-high heat with garlic, black pepper, and a pinch of salt (6–7 mins).',
            'Fold in your remaining available items (' + items.join(', ') + ') so everything warms evenly.',
            'Finish with lemon juice or light olive oil and portion according to your daily macro target above.'
          ];
        } else if (has('eggs')) {
          title = 'Loaded Studio Protein Scramble';
          meta = '8 mins • ~28g Protein • 390 kcal';
          steps = [
            'Beat 2–3 eggs with salt, pepper, and chili flakes.',
            'Lightly sauté your add-ins (' + items.filter(function (x) { return x.toLowerCase() !== 'eggs'; }).join(', ') + (items.length === 1 ? 'fresh herbs' : '') + ') for 2 minutes.',
            'Pour in eggs, fold gently over low heat for 3 minutes, and serve hot.'
          ];
        } else {
          title = 'Custom Kinetic Power Mix (' + items.slice(0, 3).join(' + ') + ')';
          meta = '10 mins • Balanced Fuel • ~420 kcal';
          steps = [
            'Prep and portion your available ingredients: ' + items.join(', ') + '.',
            'Pair your primary protein source with complex carbs for steady workout energy.',
            'Season simply with herbs, lemon, or spices and hydrate with 500ml water alongside.'
          ];
        }

        dishTitle.textContent = title;
        dishMeta.textContent = meta;
        dishSteps.innerHTML = steps.map(function (st) { return '<li>' + st + '</li>'; }).join('');
      }

      if (buildDishBtn) {
        buildDishBtn.addEventListener('click', function () {
          generateCustomDish();
          showToast('Custom dish plan built from your pantry!');
        });
      }
      updateIngCount();
      generateCustomDish();

      /* --- 10. Daily After-Workout Progress Cam & Timeline --- */
      var camVideo = document.getElementById('camVideo');
      var camPlaceholder = document.getElementById('camPlaceholder');
      var startCamBtn = document.getElementById('startCamBtn');
      var snapPhotoBtn = document.getElementById('snapPhotoBtn');
      var photoUploadInput = document.getElementById('photoUploadInput');
      var photoNoteInput = document.getElementById('photoNoteInput');
      var camCanvas = document.getElementById('camCanvas');
      var camFlash = document.getElementById('camFlash');
      var photoGallery = document.getElementById('photoGallery');
      var photoCountBadge = document.getElementById('photoCountBadge');
      var photoEmptyMsg = document.getElementById('photoEmptyMsg');
      var activeStream = null;

      function makeSampleProgressCard(dayNum, subtitle, accentColor, progressPct) {
        var c = document.createElement('canvas');
        c.width = 480;
        c.height = 360;
        var ctx = c.getContext('2d');
        var grad = ctx.createLinearGradient(0, 0, 480, 360);
        grad.addColorStop(0, '#131A24');
        grad.addColorStop(1, '#0B0E14');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 480, 360);

        // Subtle athletic grid
        ctx.strokeStyle = 'rgba(212, 255, 63, 0.08)';
        ctx.lineWidth = 1;
        for (var x = 0; x < 480; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 360); ctx.stroke(); }
        for (var y = 0; y < 360; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(480, y); ctx.stroke(); }

        // Stylized progress ring & silhouette emblem
        ctx.beginPath();
        ctx.arc(240, 152, 74, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 10;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(240, 152, 74, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * progressPct));
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('DAY ' + dayNum, 240, 158);
        ctx.fillStyle = accentColor;
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(subtitle.toUpperCase(), 240, 184);

        // Bottom badge
        ctx.fillStyle = 'rgba(10, 12, 16, 0.85)';
        ctx.fillRect(20, 298, 440, 42);
        ctx.fillStyle = '#D4FF3F';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('KINETIC CHECK-IN • SAMPLE PROGRESS PIC', 36, 324);
        return c.toDataURL('image/jpeg', 0.82);
      }

      var defaultSamplePhotos = [
        { dayIndex: 0,  date: 'Day 1',  streak: 1,  note: 'Baseline Kickoff • 74.5 kg', dataUrl: makeSampleProgressCard(1,  'Baseline Start',    '#38BDF8', 0.25) },
        { dayIndex: 7,  date: 'Day 8',  streak: 5,  note: 'Upper Body Pump • 73.4 kg',  dataUrl: makeSampleProgressCard(8,  'Momentum Built',    '#FF6B35', 0.58) },
        { dayIndex: 14, date: 'Day 15', streak: 9,  note: 'Leaner & Stronger • 72.1 kg', dataUrl: makeSampleProgressCard(15, 'Visible Definition', '#D4FF3F', 0.88) }
      ];

      var savedPhotos = loadState('kinetic_photos_v2', defaultSamplePhotos);
      var photoDaySelect = document.getElementById('photoDaySelect');

      function renderPhotos() {
        if (!photoGallery) return;
        photoGallery.innerHTML = '';
        var sorted = savedPhotos.slice().sort(function (a, b) { return a.dayIndex - b.dayIndex; });
        if (photoCountBadge) photoCountBadge.textContent = sorted.length + (sorted.length === 1 ? ' Pic Saved' : ' Pics Saved');
        if (photoEmptyMsg) photoEmptyMsg.style.display = sorted.length ? 'none' : 'block';

        sorted.forEach(function (item) {
          var card = document.createElement('div');
          card.className = 'photo-card';
          card.style.cursor = 'pointer';
          card.innerHTML =
            '<img src="' + item.dataUrl + '" alt="Workout progress photo from ' + item.date + '" loading="lazy" />' +
            '<button type="button" class="photo-del" aria-label="Delete photo">&times;</button>' +
            '<div class="photo-meta"><strong>Day ' + (item.dayIndex + 1) + '</strong><span style="color:var(--accent-volt);">' + item.streak + 'd &#128293;</span></div>' +
            (item.note ? '<div style="padding:0 10px 9px; font-size:0.74rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + item.note + '</div>' : '');

          card.addEventListener('click', function (ev) {
            if (ev.target && ev.target.classList.contains('photo-del')) return;
            openPhotoLightbox(item.dayIndex);
          });
          card.querySelector('.photo-del').addEventListener('click', function (ev) {
            ev.stopPropagation();
            savedPhotos = savedPhotos.filter(function (p) { return p.dayIndex !== item.dayIndex; });
            saveState('kinetic_photos_v2', savedPhotos);
            renderPhotos();
      renderAttendance();
            renderAttendance();
          });
          photoGallery.appendChild(card);
        });
      }

      function saveProgressImage(dataUrl) {
        var targetDay = photoDaySelect ? Number(photoDaySelect.value) : (attendance.length - 1);
        attendance[targetDay] = true;
        saveState('kinetic_attendance_v1', attendance);

        var dateLabel = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        var currentStreak = computeStreak(attendance);
        var note = (photoNoteInput && photoNoteInput.value.trim()) || ('Day ' + (targetDay + 1) + ' Post-Workout Check-In');

        // Replace existing photo on that day or add new
        savedPhotos = savedPhotos.filter(function (p) { return p.dayIndex !== targetDay; });
        savedPhotos.push({ dayIndex: targetDay, date: dateLabel, streak: currentStreak, note: note, dataUrl: dataUrl });
        saveState('kinetic_photos_v2', savedPhotos);
        if (photoNoteInput) photoNoteInput.value = '';
        renderPhotos();
        renderAttendance();
        showToast('Pic pinned to Day ' + (targetDay + 1) + ' on your streak calendar!');
      }

      /* --- 10B. Streak Calendar Photo Lightbox --- */
      var photoLightbox = document.getElementById('photoLightbox');
      var lightboxImg = document.getElementById('lightboxImg');
      var lightboxBadge = document.getElementById('lightboxBadge');
      var lightboxTitle = document.getElementById('lightboxTitle');
      var lightboxNote = document.getElementById('lightboxNote');
      var lightboxDate = document.getElementById('lightboxDate');
      var closeLightboxBtn = document.getElementById('closeLightboxBtn');
      var lightboxPrevBtn = document.getElementById('lightboxPrevBtn');
      var lightboxNextBtn = document.getElementById('lightboxNextBtn');
      var lightboxToggleDayBtn = document.getElementById('lightboxToggleDayBtn');
      var activeLightboxDay = null;

      function openPhotoLightbox(dayIdx) {
        var photo = findPhotoForDay(dayIdx);
        if (!photo || !photoLightbox) return;
        activeLightboxDay = dayIdx;
        lightboxImg.src = photo.dataUrl;
        lightboxBadge.textContent = 'Day ' + (dayIdx + 1) + ' • ' + photo.streak + '-Day Streak';
        lightboxTitle.textContent = 'Streak Calendar Snapshot';
        lightboxNote.textContent = photo.note || 'Post-Workout Check-In';
        lightboxDate.textContent = photo.date;
        lightboxToggleDayBtn.textContent = attendance[dayIdx] ? 'Unmark Day ' + (dayIdx + 1) : 'Mark Day ' + (dayIdx + 1) + ' Done';
        photoLightbox.classList.add('is-open');
      }

      function stepLightbox(dir) {
        var sorted = savedPhotos.slice().sort(function (a, b) { return a.dayIndex - b.dayIndex; });
        if (sorted.length < 2) return;
        var pos = sorted.findIndex(function (p) { return p.dayIndex === activeLightboxDay; });
        var nextPos = (pos + dir + sorted.length) % sorted.length;
        openPhotoLightbox(sorted[nextPos].dayIndex);
      }

      if (closeLightboxBtn) closeLightboxBtn.addEventListener('click', function () { photoLightbox.classList.remove('is-open'); });
      if (lightboxPrevBtn) lightboxPrevBtn.addEventListener('click', function () { stepLightbox(-1); });
      if (lightboxNextBtn) lightboxNextBtn.addEventListener('click', function () { stepLightbox(1); });
      if (lightboxToggleDayBtn) {
        lightboxToggleDayBtn.addEventListener('click', function () {
          if (activeLightboxDay === null) return;
          attendance[activeLightboxDay] = !attendance[activeLightboxDay];
          saveState('kinetic_attendance_v1', attendance);
          renderAttendance();
          photoLightbox.classList.remove('is-open');
          showToast('Day ' + (activeLightboxDay + 1) + ' attendance updated.');
        });
      }

      /* --- 10C. Transformation Recap Video Player & WebM Exporter --- */
      var recapModal = document.getElementById('recapModal');
      var recapCanvas = document.getElementById('recapCanvas');
      var recapProgressFill = document.getElementById('recapProgressFill');
      var recapPlayBtn = document.getElementById('recapPlayBtn');
      var recapSpeedBtn = document.getElementById('recapSpeedBtn');
      var recapDownloadBtn = document.getElementById('recapDownloadBtn');
      var closeRecapBtn = document.getElementById('closeRecapBtn');
      var recapStatusText = document.getElementById('recapStatusText');
      var openRecapBtn = document.getElementById('openRecapBtn');
      var openRecapFromStreakBtn = document.getElementById('openRecapFromStreakBtn');

      var recapRaf = null;
      var recapPlaying = false;
      var recapFrames = [];
      var recapStartTime = 0;
      var recapMsPerSlide = 1500;
      var recapElapsed = 0;

      function drawCover(ctx, img, w, h, zoom) {
        var scale = Math.max(w / img.width, h / img.height) * zoom;
        var dw = img.width * scale;
        var dh = img.height * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }

      function renderRecapFrame(now) {
        if (!recapCanvas || recapFrames.length === 0) return;
        var ctx = recapCanvas.getContext('2d');
        var w = recapCanvas.width;
        var h = recapCanvas.height;

        if (recapPlaying) {
          recapElapsed = now - recapStartTime;
        }
        var totalDur = recapFrames.length * recapMsPerSlide;
        var loopTime = recapElapsed % totalDur;
        var idx = Math.floor(loopTime / recapMsPerSlide);
        var nextIdx = (idx + 1) % recapFrames.length;
        var slideProgress = (loopTime % recapMsPerSlide) / recapMsPerSlide;

        ctx.fillStyle = '#0A0C10';
        ctx.fillRect(0, 0, w, h);

        // Ken Burns subtle zoom on current frame
        var cur = recapFrames[idx];
        var nxt = recapFrames[nextIdx];
        ctx.save();
        ctx.globalAlpha = 1;
        drawCover(ctx, cur.img, w, h, 1 + slideProgress * 0.08);
        ctx.restore();

        // Smooth crossfade during final 25% of each slide
        if (slideProgress > 0.75 && recapFrames.length > 1) {
          var fade = (slideProgress - 0.75) / 0.25;
          ctx.save();
          ctx.globalAlpha = fade;
          drawCover(ctx, nxt.img, w, h, 1.0);
          ctx.restore();
        }

        // Cinematic gradient & Kinetic Transformation Overlay
        var grad = ctx.createLinearGradient(0, h - 130, 0, h);
        grad.addColorStop(0, 'rgba(10, 12, 16, 0)');
        grad.addColorStop(1, 'rgba(10, 12, 16, 0.88)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, h - 130, w, 130);

        // Top badge
        ctx.fillStyle = 'rgba(10, 12, 16, 0.72)';
        ctx.fillRect(20, 20, 215, 34);
        ctx.fillStyle = '#D4FF3F';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('KINETIC RECAP • ' + (idx + 1) + ' / ' + recapFrames.length, 32, 42);

        // Bottom caption
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('DAY ' + (cur.meta.dayIndex + 1) + '  •  ' + cur.meta.streak + '-DAY STREAK', 24, h - 54);
        ctx.fillStyle = '#D4FF3F';
        ctx.font = '600 15px sans-serif';
        ctx.fillText(cur.meta.note || 'Post-Workout Transformation Check-In', 24, h - 26);

        if (recapProgressFill) {
          recapProgressFill.style.width = Math.round((loopTime / totalDur) * 100) + '%';
        }

        if (recapPlaying) {
          recapRaf = requestAnimationFrame(renderRecapFrame);
        }
      }

      function stopRecap() {
        recapPlaying = false;
        if (recapRaf) { cancelAnimationFrame(recapRaf); recapRaf = null; }
      }

      function openRecapModal() {
        var sorted = savedPhotos.slice().sort(function (a, b) { return a.dayIndex - b.dayIndex; });
        if (sorted.length === 0) {
          showToast('Snap or upload at least 1 progress photo to generate your recap video!');
          return;
        }
        stopRecap();
        recapFrames = [];
        var loaded = 0;
        sorted.forEach(function (item, idx) {
          var img = new Image();
          img.onload = function () {
            recapFrames[idx] = { img: img, meta: item };
            loaded++;
            if (loaded === sorted.length) {
              recapModal.classList.add('is-open');
              recapPlaying = true;
              recapElapsed = 0;
              recapStartTime = performance.now();
              if (recapPlayBtn) recapPlayBtn.innerHTML = '&#10074;&#10074; Pause';
              recapRaf = requestAnimationFrame(renderRecapFrame);
            }
          };
          img.src = item.dataUrl;
        });
      }

      if (openRecapBtn) openRecapBtn.addEventListener('click', openRecapModal);
      if (openRecapFromStreakBtn) openRecapFromStreakBtn.addEventListener('click', openRecapModal);
      if (closeRecapBtn) {
        closeRecapBtn.addEventListener('click', function () {
          stopRecap();
          recapModal.classList.remove('is-open');
        });
      }
      if (recapPlayBtn) {
        recapPlayBtn.addEventListener('click', function () {
          if (recapPlaying) {
            stopRecap();
            recapPlayBtn.innerHTML = '&#9654; Play';
          } else {
            recapPlaying = true;
            recapStartTime = performance.now() - recapElapsed;
            recapPlayBtn.innerHTML = '&#10074;&#10074; Pause';
            recapRaf = requestAnimationFrame(renderRecapFrame);
          }
        });
      }
      if (recapSpeedBtn) {
        recapSpeedBtn.addEventListener('click', function () {
          recapMsPerSlide = recapMsPerSlide === 1500 ? 850 : 1500;
          recapSpeedBtn.textContent = recapMsPerSlide === 850 ? 'Speed: 2x' : 'Speed: 1x';
          recapStartTime = performance.now();
          recapElapsed = 0;
        });
      }
      if (recapDownloadBtn) {
        recapDownloadBtn.addEventListener('click', function () {
          if (!recapCanvas || typeof recapCanvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
            showToast('Video export is unavailable in this browser preview—playback still works live!');
            return;
          }
          try {
            var stream = recapCanvas.captureStream(30);
            var recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
            var chunks = [];
            recorder.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
            recorder.onstop = function () {
              var blob = new Blob(chunks, { type: 'video/webm' });
              var url = URL.createObjectURL(blob);
              var a = document.createElement('a');
              a.href = url;
              a.download = 'kinetic-transformation-recap.webm';
              a.click();
              setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
              if (recapStatusText) recapStatusText.textContent = 'Recap video downloaded! Share your transformation reel.';
              showToast('Transformation recap video saved (.webm)!');
            };
            recapPlaying = true;
            recapElapsed = 0;
            recapStartTime = performance.now();
            if (!recapRaf) recapRaf = requestAnimationFrame(renderRecapFrame);
            recorder.start();
            if (recapStatusText) recapStatusText.textContent = 'Recording your transformation reel...';
            var recordMs = Math.min(8000, recapFrames.length * recapMsPerSlide + 300);
            setTimeout(function () { if (recorder.state === 'recording') recorder.stop(); }, recordMs);
          } catch (err) {
            showToast('Could not export video in this browser—try Chrome or Edge desktop.');
          }
        });
      }

      if (startCamBtn) {
        startCamBtn.addEventListener('click', function () {
          if (activeStream) {
            activeStream.getTracks().forEach(function (t) { t.stop(); });
            activeStream = null;
            camVideo.classList.remove('is-live');
            camPlaceholder.style.display = 'block';
            startCamBtn.textContent = 'Start Live Camera';
            snapPhotoBtn.disabled = true;
            return;
          }
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            showToast('Live camera unavailable here—use "Upload / Take Photo" instead!');
            return;
          }
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
            .then(function (stream) {
              activeStream = stream;
              camVideo.srcObject = stream;
              camVideo.classList.add('is-live');
              camPlaceholder.style.display = 'none';
              startCamBtn.textContent = 'Stop Camera';
              snapPhotoBtn.disabled = false;
            })
            .catch(function () {
              showToast('Camera access blocked—use "Upload / Take Photo" right next to it!');
            });
        });
      }

      if (snapPhotoBtn) {
        snapPhotoBtn.addEventListener('click', function (e) {
          if (!activeStream || !camCanvas || !camVideo) return;
          camCanvas.width = 480;
          camCanvas.height = 360;
          var ctx = camCanvas.getContext('2d');
          ctx.drawImage(camVideo, 0, 0, 480, 360);
          // Kinetic watermark stamp
          ctx.fillStyle = 'rgba(10, 12, 16, 0.72)';
          ctx.fillRect(14, 314, 230, 32);
          ctx.fillStyle = '#D4FF3F';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText('KINETIC • ' + computeStreak(attendance) + '-Day Streak', 24, 335);

          if (camFlash) {
            camFlash.classList.add('is-flashing');
            setTimeout(function () { camFlash.classList.remove('is-flashing'); }, 220);
          }
          fireConfetti(e.clientX || window.innerWidth / 2, e.clientY || 300);
          saveProgressImage(camCanvas.toDataURL('image/jpeg', 0.72));
        });
      }

      if (photoUploadInput) {
        photoUploadInput.addEventListener('change', function (e) {
          var file = e.target.files && e.target.files[0];
          if (!file) return;
          var reader = new FileReader();
          reader.onload = function (ev) {
            var img = new Image();
            img.onload = function () {
              camCanvas.width = 480;
              camCanvas.height = 480;
              var ctx = camCanvas.getContext('2d');
              var minSide = Math.min(img.width, img.height);
              var sx = (img.width - minSide) / 2;
              var sy = (img.height - minSide) / 2;
              ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 480, 480);
              ctx.fillStyle = 'rgba(10, 12, 16, 0.72)';
              ctx.fillRect(14, 434, 235, 32);
              ctx.fillStyle = '#D4FF3F';
              ctx.font = 'bold 14px sans-serif';
              ctx.fillText('KINETIC • ' + computeStreak(attendance) + '-Day Streak', 24, 455);
              saveProgressImage(camCanvas.toDataURL('image/jpeg', 0.72));
            };
            img.src = ev.target.result;
          };
          reader.readAsDataURL(file);
          photoUploadInput.value = '';
        });
      }
      renderPhotos();

      /* --- 11. Gym Music Deck (Built-in Web Audio Synth + Spotify/YouTube Embed) --- */
      var audioCtx = null;
      var beatTimer = null;
      var beatStep = 0;
      var currentBpm = 128;
      var currentMode = 'Warm-Up House';
      var beatPlayBtn = document.getElementById('beatPlayBtn');
      var beatVolume = document.getElementById('beatVolume');
      var beatStatus = document.getElementById('beatStatus');
      var eqBars = document.getElementById('eqBars');

      function playPulseStep() {
        if (!audioCtx) return;
        var now = audioCtx.currentTime;
        var vol = beatVolume ? parseFloat(beatVolume.value) : 0.25;

        // Punchy kick on every quarter beat (step 0, 2, 4, 6)
        if (beatStep % 2 === 0) {
          var osc = audioCtx.createOscillator();
          var gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(145, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.13);
          gain.gain.setValueAtTime(vol, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now);
          osc.stop(now + 0.16);
        }
        // Crisp off-beat synth stab
        if (beatStep % 2 === 1) {
          var hi = audioCtx.createOscillator();
          var hGain = audioCtx.createGain();
          hi.type = 'triangle';
          hi.frequency.setValueAtTime(currentBpm >= 150 ? 520 : 390, now);
          hGain.gain.setValueAtTime(vol * 0.28, now);
          hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          hi.connect(hGain);
          hGain.connect(audioCtx.destination);
          hi.start(now);
          hi.stop(now + 0.09);
        }
        beatStep = (beatStep + 1) % 8;
      }

      function stopBeat() {
        clearInterval(beatTimer);
        beatTimer = null;
        if (beatPlayBtn) beatPlayBtn.innerHTML = '&#9654; Play Studio Beat';
        if (eqBars) eqBars.classList.remove('is-playing');
        if (beatStatus) beatStatus.textContent = 'Paused: ' + currentBpm + ' BPM ' + currentMode;
      }

      function startBeat() {
        try {
          var AudioContextClass = window.AudioContext || window.webkitAudioContext;
          if (!audioCtx) audioCtx = new AudioContextClass();
          if (audioCtx.state === 'suspended') audioCtx.resume();
        } catch (err) {
          showToast('Web Audio unavailable in this browser.');
          return;
        }
        clearInterval(beatTimer);
        var intervalMs = Math.round((60000 / currentBpm) / 2);
        playPulseStep();
        beatTimer = setInterval(playPulseStep, intervalMs);
        if (beatPlayBtn) beatPlayBtn.innerHTML = '&#10074;&#10074; Pause Beat';
        if (eqBars) eqBars.classList.add('is-playing');
        if (beatStatus) beatStatus.textContent = 'Playing: ' + currentBpm + ' BPM ' + currentMode;
      }

      if (beatPlayBtn) {
        beatPlayBtn.addEventListener('click', function () {
          if (beatTimer) stopBeat();
          else startBeat();
        });
      }

      document.querySelectorAll('#bpmChips .chip').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('#bpmChips .chip').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
          btn.setAttribute('aria-pressed', 'true');
          currentBpm = Number(btn.dataset.bpm);
          currentMode = btn.dataset.mode;
          if (beatTimer) startBeat();
          else if (beatStatus) beatStatus.textContent = 'Ready: ' + currentBpm + ' BPM ' + currentMode;
        });
      });

      // External Spotify / YouTube Embed Loader
      var musicLinkForm = document.getElementById('musicLinkForm');
      var musicUrlInput = document.getElementById('musicUrlInput');
      var musicEmbedBox = document.getElementById('musicEmbedBox');

      function loadMusicEmbed(rawUrl) {
        var url = (rawUrl || '').trim();
        if (!url || !musicEmbedBox) return;
        var embedSrc = '';

        var spMatch = url.match(/open\.spotify\.com\/(playlist|album|track)\/([a-zA-Z0-9]+)/);
        var ytList = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
        var ytVid = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);

        if (spMatch) {
          embedSrc = 'https://open.spotify.com/embed/' + spMatch[1] + '/' + spMatch[2] + '?utm_source=generator&theme=0';
        } else if (ytList) {
          embedSrc = 'https://www.youtube.com/embed/videoseries?list=' + ytList[1];
        } else if (ytVid) {
          embedSrc = 'https://www.youtube.com/embed/' + ytVid[1];
        }

        if (embedSrc) {
          musicEmbedBox.innerHTML =
            '<iframe src="' + embedSrc + '" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="Embedded Gym Music Playlist"></iframe>';
          showToast('Gym playlist connected!');
        } else {
          showToast('Paste a valid Spotify or YouTube playlist/track URL.');
        }
      }

      if (musicLinkForm) {
        musicLinkForm.addEventListener('submit', function (e) {
          e.preventDefault();
          loadMusicEmbed(musicUrlInput.value);
        });
      }
      document.querySelectorAll('.preset-music-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (musicUrlInput) musicUrlInput.value = btn.dataset.url;
          loadMusicEmbed(btn.dataset.url);
        });
      });
    })();
  