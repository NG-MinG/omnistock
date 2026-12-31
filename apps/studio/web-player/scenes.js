/* 19 bespoke 60fps live-animated Omnistock operational scenes (zero static screenshots!) */
(function () {
  // ---- Motion math helpers (LottieFiles Corporate/Premium easing) ----
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutBack = (t) => {
    const c1 = 1.4, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  const fmtVnd = (n) => Math.round(n).toLocaleString('vi-VN') + ' ₫';
  const cur = () => window.OMNISTOCK_CURSOR;

  function moveCursor(p, stops) {
    // stops: [{t, x, y, click?}]
    if (!stops || !stops.length) { cur().hide(); return; }
    if (p < stops[0].t - 0.04 || p > stops[stops.length - 1].t + 0.08) { cur().hide(); return; }
    let a = stops[0], b = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++) {
      if (p >= stops[i].t && p <= stops[i + 1].t) { a = stops[i]; b = stops[i + 1]; break; }
    }
    const lt = a === b ? 1 : easeInOut(seg(p, a.t, b.t));
    const x = lerp(a.x, b.x, lt);
    const y = lerp(a.y, b.y, lt);
    const click = stops.some((s) => s.click && p >= s.t - 0.005 && p <= s.t + 0.045);
    const hit = stops.find((s) => s.click && p >= s.t && p <= s.t + 0.03);
    if (hit) cur().sfxPop(`${hit.t}`);
    cur().set(x, y, true, click);
  }

  function layoutInfo(spec, html) {
    return `
      <div class="sc-root">
        <div class="sc-info">
          <div class="role-chip ${spec.role}">
            <span style="width:7px;height:7px;border-radius:50%;background:currentColor"></span>
            ${spec.roleLabel}
          </div>
          <h2 class="sc-title">${spec.title}</h2>
          <p class="sc-sub">${spec.sub}</p>
          <div class="sc-beats">
            ${spec.beats.map((b, i) => `<div class="sc-beat" data-beat="${i}"><span class="bnum">${i + 1}</span><span>${b}</span></div>`).join('')}
          </div>
          ${spec.rule ? `<div class="sc-rule"><span>!</span><span>${spec.rule}</span></div>` : ''}
        </div>
        <div class="sc-stage">${html}</div>
      </div>
    `;
  }

  function animBeats(root, p) {
    const els = root.querySelectorAll('.sc-beat');
    const n = els.length;
    els.forEach((el, i) => {
      const start = 0.04 + i * 0.05;
      const enter = easeOut(seg(p, start, start + 0.08));
      el.style.opacity = enter;
      el.style.transform = `translateX(${lerp(-18, 0, enter)}px)`;
      const activeIdx = Math.min(n - 1, Math.floor(p * n));
      el.classList.toggle('on', i === activeIdx);
      el.classList.toggle('done', i < activeIdx);
    });
    const info = root.querySelector('.sc-info');
    if (info) {
      const e = easeOut(seg(p, 0, 0.1));
      info.querySelector('.sc-title').style.opacity = e;
      info.querySelector('.sc-title').style.transform = `translateY(${lerp(18, 0, e)}px)`;
      info.querySelector('.sc-sub').style.opacity = easeOut(seg(p, 0.02, 0.12));
    }
  }

  function winShell(title, bodyHtml, extraStyle = '') {
    return `
      <div class="ui-win" style="${extraStyle}">
        <div class="ui-win-bar">
          <div class="ui-dots"><i></i><i></i><i></i></div>
          <div class="ui-bar-title"><b></b><span>${title}</span></div>
          <div style="width:42px"></div>
        </div>
        <div class="ui-win-body">${bodyHtml}</div>
      </div>
    `;
  }

  function qrGridSvg(seed, size = 120) {
    const cells = 9;
    const step = size / cells;
    let rects = '';
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const corner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
        const on = corner ? (x === 0 || x === 2 || x === 6 || x === 8 || y === 0 || y === 2 || y === 6 || y === 8 || (x === 1 && y === 1) || (x === 7 && y === 1) || (x === 1 && y === 7))
                          : ((x * 7 + y * 13 + seed * 19) % 3 !== 0);
        if (on) rects += `<rect x="${x * step + 1}" y="${y * step + 1}" width="${step - 2}" height="${step - 2}" rx="2" fill="#020558"/>`;
      }
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${rects}</svg>`;
  }

  const S = {};

  // =========================================================================
  // 1. INTRO — Animated 3-pillar ecosystem with flowing data packets
  // =========================================================================
  S.intro = {
    title: 'Tổng quan quy trình',
    mount(el) {
      el.innerHTML = `
        <div class="sc-root center">
          <div id="inLogo" style="display:flex;align-items:center;gap:14px;padding:10px 22px 10px 10px;border-radius:999px;background:#fff;border:1px solid #dde1f0;box-shadow:var(--shadow-card);margin-bottom:26px">
            <img src="../public-training/logo.svg" style="width:42px;height:42px;border-radius:12px" />
            <div style="text-align:left"><strong style="display:block;font-size:17px;color:var(--ink)">Omnistock</strong><span style="font-size:12px;color:var(--subtle)">Live Animated Training</span></div>
          </div>
          <h1 id="inTitle" style="margin:0;font-size:62px;line-height:1.1;font-weight:800;color:var(--ink);letter-spacing:-0.03em">
            Nghiệp vụ <span style="color:var(--primary-logo)">Nhà hàng &amp; Buffet</span>
          </h1>
          <p id="inSub" style="margin:18px 0 42px;font-size:22px;color:var(--muted);max-width:820px">
            Toàn bộ luồng vận hành thực tế chạy trực tiếp từ thiết lập quán đến trải nghiệm khách hàng.
          </p>
          <div style="position:relative;display:flex;align-items:center;justify-content:center;gap:64px;width:1240px;height:250px">
            <svg width="1240" height="250" viewBox="0 0 1240 250" style="position:absolute;inset:0;pointer-events:none">
              <defs>
                <linearGradient id="flowGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stop-color="#323dd1"/>
                  <stop offset="50%" stop-color="#0f766e"/>
                  <stop offset="100%" stop-color="#4f46e5"/>
                </linearGradient>
              </defs>
              <path id="fp1" d="M 396 125 C 414 82, 442 82, 460 125" fill="none" stroke="#a6b2f6" stroke-width="4" stroke-dasharray="7 7"/>
              <path id="fp2" d="M 780 125 C 798 168, 826 168, 844 125" fill="none" stroke="#7dd0c6" stroke-width="4" stroke-dasharray="7 7"/>
              <circle id="pkt1" r="7" fill="#323dd1"/>
              <circle id="pkt2" r="7" fill="#0f766e"/>
              <circle id="pkt3" r="5" fill="#4f46e5"/>
            </svg>
            ${[
              { n: '01', t: 'Quản trị', d: '2FA · Thực đơn · Vé buffet · Mã QR', c: '#323dd1', s: '#e8eafe' },
              { n: '02', t: 'Nhân viên & Bếp', d: 'Đặt bàn · Mở ca · Bán vé · Bếp 3 cột', c: '#0f766e', s: '#e4f6f4' },
              { n: '03', t: 'Khách hàng', d: 'Quét QR · Tự gọi món · Kiểm bill', c: '#4f46e5', s: '#edeaff' },
            ].map((k, i) => `
              <div class="mv-card in-node" data-i="${i}" style="width:320px;padding:28px;text-align:left;border:1.5px solid ${k.c}30;border-radius:22px;box-shadow:var(--shadow-win);position:relative;z-index:2">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
                  <span style="padding:5px 12px;border-radius:999px;background:${k.s};color:${k.c};font-size:12px;font-weight:800">Phần ${k.n}</span>
                  <span class="in-dot" style="width:11px;height:11px;border-radius:50%;background:${k.c}"></span>
                </div>
                <strong style="font-size:26px;color:var(--ink);display:block">${k.t}</strong>
                <span style="font-size:15px;color:var(--muted);display:block;margin-top:8px;line-height:1.45">${k.d}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      const nodes = el.querySelectorAll('.in-node');
      const fp1 = el.querySelector('#fp1'), fp2 = el.querySelector('#fp2');
      const pkt1 = el.querySelector('#pkt1'), pkt2 = el.querySelector('#pkt2'), pkt3 = el.querySelector('#pkt3');
      return {
        update(p) {
          const e = easeOut(seg(p, 0, 0.14));
          el.querySelector('#inLogo').style.transform = `scale(${lerp(0.86, 1, easeOutBack(seg(p, 0, 0.14)))})`;
          el.querySelector('#inLogo').style.opacity = e;
          el.querySelector('#inTitle').style.transform = `translateY(${lerp(24, 0, e)}px)`;
          el.querySelector('#inTitle').style.opacity = e;
          el.querySelector('#inSub').style.opacity = easeOut(seg(p, 0.06, 0.2));
          nodes.forEach((n, i) => {
            const s = easeOutBack(seg(p, 0.04 + i * 0.045, 0.16 + i * 0.045));
            const pulse = Math.sin(p * Math.PI * 6 - i * 1.3) * 4;
            n.style.opacity = clamp(seg(p, 0.04 + i * 0.045, 0.12 + i * 0.045));
            n.style.transform = `translateY(${lerp(28, 0, s) + (p > 0.2 ? pulse : 0)}px) scale(${lerp(0.92, 1, s)})`;
          });
          // Packets travel smoothly along Bézier paths
          const l1 = fp1.getTotalLength(), l2 = fp2.getTotalLength();
          const pt1 = fp1.getPointAtLength(((p * 3.8) % 1) * l1);
          const pt2 = fp2.getPointAtLength((((p * 3.8) + 0.35) % 1) * l2);
          const pt3 = fp1.getPointAtLength((((p * 3.8) + 0.55) % 1) * l1);
          pkt1.setAttribute('cx', pt1.x); pkt1.setAttribute('cy', pt1.y); pkt1.style.opacity = p > 0.15 ? 1 : 0;
          pkt2.setAttribute('cx', pt2.x); pkt2.setAttribute('cy', pt2.y); pkt2.style.opacity = p > 0.18 ? 1 : 0;
          pkt3.setAttribute('cx', pt3.x); pkt3.setAttribute('cy', pt3.y); pkt3.style.opacity = p > 0.22 ? 0.75 : 0;
        },
      };
    },
  };

  // =========================================================================
  // 2. ADMIN-STAFF — 2FA OTP typing + Role permission toggles + Instant revoke
  // =========================================================================
  S['admin-staff'] = {
    title: 'Nhân sự & phân quyền',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'quan-tri', roleLabel: 'Chủ quán · Quản lý',
        title: 'Nhân sự & phân quyền',
        sub: 'Bảo mật 2 lớp cho chủ quán, tách rõ từng vai trò nhân viên.',
        beats: ['Xác thực 2 lớp bằng mã 6 số', 'Bảng phân quyền từng vai trò', 'Ngừng quyền ngay khi nghỉ việc'],
        rule: 'Quản lý không tự nâng quyền mình',
      }, winShell('Nhân viên & Phân quyền · 2FA', `
        <div style="display:grid;grid-template-columns:1fr 1.15fr;gap:20px;height:100%">
          <!-- Left: 2FA card -->
          <div class="mv-card" style="display:flex;flex-direction:column;gap:14px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:17px;color:var(--ink)">Xác thực 2 lớp (Chủ quán)</strong>
              <span id="s2Badge" class="mv-pill warn">Đang nhập</span>
            </div>
            <div style="display:flex;gap:8px;justify-content:center;padding:18px 0">
              ${[0,1,2,3,4,5].map(i => `<div class="otp-box" data-i="${i}" style="width:48px;height:58px;border-radius:12px;border:2px solid #d5daf0;background:#f7f8fd;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800;color:var(--ink)">—</div>`).join('')}
            </div>
            <div id="s2Shield" style="padding:14px;border-radius:14px;background:var(--teal-soft);color:var(--teal);font-weight:700;font-size:14px;display:flex;align-items:center;gap:10px;opacity:0">
              <span style="width:28px;height:28px;border-radius:50%;background:var(--teal);color:#fff;display:flex;align-items:center;justify-content:center">✓</span>
              Đã bật 2FA · Bảo vệ tài khoản chủ quán
            </div>
            <div style="margin-top:auto;padding-top:12px;border-top:1px solid var(--line)">
              <strong style="font-size:14px;color:var(--ink);display:block;margin-bottom:10px">Tài khoản nhân viên</strong>
              ${[
                { n: 'Lan ca sáng', r: 'Thu ngân', c: '#0f766e' },
                { n: 'Minh phục vụ', r: 'Phục vụ', c: '#4652e0' },
                { n: 'Hùng bếp trưởng', r: 'Bếp', c: '#b45309' },
              ].map((u, i) => `
                <div class="staff-row" data-i="${i}" style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px dashed #e7eaf5">
                  <div style="display:flex;align-items:center;gap:10px">
                    <div style="width:34px;height:34px;border-radius:10px;background:${u.c}1c;color:${u.c};font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center">${u.n.slice(0,2).toUpperCase()}</div>
                    <div><strong style="font-size:14px;display:block">${u.n}</strong><span style="font-size:12px;color:var(--subtle)">${u.r}</span></div>
                  </div>
                  <span class="mv-pill teal staff-st" data-i="${i}">Đang làm</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Right: Live permission matrix -->
          <div class="mv-card" style="display:flex;flex-direction:column;gap:12px">
            <strong style="font-size:17px;color:var(--ink)">Bảng phân quyền theo vai trò</strong>
            <div style="display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;font-size:12px;font-weight:700;color:var(--subtle);padding:6px 0;border-bottom:1px solid var(--line)">
              <span>Nghiệp vụ</span><span style="text-align:center">Quản lý</span><span style="text-align:center">Thu ngân</span><span style="text-align:center">Phục vụ</span>
            </div>
            ${[
              ['Mở bàn, gọi món', 1, 1, 1],
              ['Thu tiền, giữ ca', 1, 1, 0],
              ['Duyệt hủy món', 1, 0, 0],
              ['Đổi giá & thực đơn', 1, 0, 0],
              ['Xem nhật ký bảo mật', 0, 0, 0],
            ].map((row, r) => `
              <div class="perm-row" data-r="${r}" style="display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;align-items:center;padding:12px 0;border-bottom:1px solid #f0f2fa;font-size:14px;font-weight:500">
                <span>${row[0]}</span>
                ${[row[1], row[2], row[3]].map(ok => `<div style="text-align:center"><span style="display:inline-flex;width:26px;height:26px;border-radius:8px;align-items:center;justify-content:center;font-weight:800;font-size:13px;background:${ok ? '#e4f6f4' : '#f1f3fa'};color:${ok ? '#0f766e' : '#9aa1bc'}">${ok ? '✓' : '—'}</span></div>`).join('')}
              </div>
            `).join('')}
            <div style="margin-top:auto;display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-radius:14px;background:#fff4f6;border:1px solid #f9cbd4">
              <div><strong style="font-size:14px;color:var(--rose);display:block">Ngừng quyền khi nghỉ việc</strong><span style="font-size:12px;color:var(--muted)">Mất phiên đăng nhập tức thì, giữ nguyên lịch sử</span></div>
              <button id="revokeBtn" class="mv-btn danger" style="padding:8px 14px;font-size:13px">Ngừng quyền</button>
            </div>
          </div>
        </div>
      `));
      const digits = ['4','8','2','9','1','6'];
      const otpBoxes = el.querySelectorAll('.otp-box');
      const permRows = el.querySelectorAll('.perm-row');
      return {
        update(p) {
          animBeats(el, p);
          otpBoxes.forEach((b, i) => {
            const on = p >= 0.08 + i * 0.035;
            b.textContent = on ? digits[i] : '—';
            b.style.borderColor = on ? '#4652e0' : '#d5daf0';
            b.style.background = on ? '#eef0ff' : '#f7f8fd';
            b.style.transform = on ? `scale(${lerp(1.12, 1, easeOut(seg(p, 0.08 + i * 0.035, 0.14 + i * 0.035)))})` : 'scale(1)';
          });
          const shieldOn = p >= 0.32;
          el.querySelector('#s2Shield').style.opacity = easeOut(seg(p, 0.3, 0.38));
          const b2 = el.querySelector('#s2Badge');
          b2.className = shieldOn ? 'mv-pill teal' : 'mv-pill warn';
          b2.textContent = shieldOn ? 'Đã bảo mật' : 'Đang nhập';
          permRows.forEach((r, i) => {
            const on = easeOut(seg(p, 0.38 + i * 0.05, 0.48 + i * 0.05));
            r.style.opacity = on;
            r.style.transform = `translateY(${lerp(12, 0, on)}px)`;
          });
          const revoked = p >= 0.78;
          const st = el.querySelector('.staff-st[data-i="1"]');
          st.className = revoked ? 'mv-pill rose staff-st' : 'mv-pill teal staff-st';
          st.textContent = revoked ? 'Đã ngừng' : 'Đang làm';
          el.querySelector('.staff-row[data-i="1"]').style.opacity = revoked ? '0.6' : '1';
          moveCursor(p, [
            { t: 0.68, x: 1180, y: 500 },
            { t: 0.77, x: 1410, y: 650, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 3. ADMIN-MENU — Menu items + combo + time window slider + safe price edit
  // =========================================================================
  S['admin-menu'] = {
    title: 'Thực đơn, combo & giờ bán',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'quan-tri', roleLabel: 'Chủ quán · Quản lý',
        title: 'Thực đơn, combo & giờ bán',
        sub: 'Tạo nhóm món, tùy chọn, combo hoặc nhập nhanh cả bảng từ Excel.',
        beats: ['Thêm món, ảnh & tùy chọn cỡ', 'Combo & nhập nhanh từ Excel', 'Đặt khung giờ bán riêng từng nhóm'],
        rule: 'Đổi giá không đổi bill đang ăn',
      }, winShell('Thực đơn chung · Combo & Khung giờ', `
        <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:20px;height:100%">
          <div style="display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:18px;color:var(--ink)">Món ăn &amp; Đồ uống</strong>
              <span class="mv-pill indigo">+ Nhập từ Excel</span>
            </div>
            ${[
              { n: 'Phở bò tái nạm', g: 'Món chính · Cỡ lớn/nhỏ', pr: '60.000 ₫', c: '#4652e0', ic: '🍜' },
              { n: 'Bò nướng lá lốt', g: 'Món nướng · Buffet', pr: '95.000 ₫', c: '#b45309', ic: '🥩' },
              { n: 'Trà sữa ô long', g: 'Đồ uống · Topping, ít đá', pr: '35.000 ₫', c: '#0f766e', ic: '🧋' },
              { n: 'Combo Lẩu Nướng Đôi', g: 'Combo · Tiết kiệm 45.000 ₫', pr: '249.000 ₫', c: '#4f46e5', ic: '🍲' },
            ].map((m, i) => `
              <div class="mv-card menu-it" data-i="${i}" style="display:flex;align-items:center;justify-content:space-between;padding:13px 16px">
                <div style="display:flex;align-items:center;gap:13px">
                  <div style="width:46px;height:46px;border-radius:12px;background:${m.c}16;display:flex;align-items:center;justify-content:center;font-size:24px">${m.ic}</div>
                  <div><strong style="font-size:16px;color:var(--ink);display:block">${m.n}</strong><span style="font-size:12px;color:var(--subtle)">${m.g}</span></div>
                </div>
                <strong class="tabular menu-pr" data-i="${i}" style="font-size:16px;color:var(--primary-logo)">${m.pr}</strong>
              </div>
            `).join('')}
          </div>
          <div style="display:flex;flex-direction:column;gap:14px">
            <div class="mv-card" style="padding:18px">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                <strong style="font-size:16px;color:var(--ink)">Chỉ bán theo giờ</strong>
                <span class="mv-pill teal">Đang bật</span>
              </div>
              <div style="font-size:13px;color:var(--muted);margin-bottom:10px">Nhóm: <b>Menu ăn sáng</b></div>
              <div style="height:26px;border-radius:999px;background:#edf0fa;position:relative;overflow:hidden">
                <div id="timeBand" style="position:absolute;top:0;bottom:0;left:25%;width:0%;border-radius:999px;background:linear-gradient(90deg,#323dd1,#4652e0)"></div>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--subtle);margin-top:8px;font-weight:600">
                <span>00:00</span><span style="color:var(--primary-logo)">06:00 → 11:00</span><span>24:00</span>
              </div>
            </div>
            <div id="priceNote" class="mv-card" style="padding:18px;background:#f0fdfb;border-color:#9fe0d7">
              <strong style="font-size:15px;color:var(--teal);display:block;margin-bottom:6px">Đổi giá an toàn</strong>
              <div style="display:flex;justify-content:space-between;font-size:14px;padding:7px 0;border-bottom:1px dashed #c4eae4">
                <span>Bill Bàn 2 (đang ăn)</span><strong class="tabular">Giữ 60.000 ₫</strong>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:14px;padding:7px 0">
                <span>Món gọi sau đó</span><strong id="newPriceVal" class="tabular" style="color:var(--primary-logo)">65.000 ₫</strong>
              </div>
            </div>
          </div>
        </div>
      `));
      const items = el.querySelectorAll('.menu-it');
      return {
        update(p) {
          animBeats(el, p);
          items.forEach((it, i) => {
            const e = easeOutBack(seg(p, 0.06 + i * 0.07, 0.2 + i * 0.07));
            it.style.opacity = clamp(seg(p, 0.06 + i * 0.07, 0.16 + i * 0.07));
            it.style.transform = `translateY(${lerp(20, 0, e)}px)`;
          });
          el.querySelector('#timeBand').style.width = `${lerp(0, 32, easeOut(seg(p, 0.42, 0.62)))}%`;
          const changed = p >= 0.72;
          const p0 = el.querySelector('.menu-pr[data-i="0"]');
          p0.textContent = changed ? '65.000 ₫' : '60.000 ₫';
          p0.style.color = changed ? '#b45309' : '#323dd1';
          el.querySelector('#priceNote').style.opacity = easeOut(seg(p, 0.66, 0.78));
          moveCursor(p, [
            { t: 0.64, x: 930, y: 270 },
            { t: 0.71, x: 940, y: 270, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 4. ADMIN-BUFFET — Live Buffet Ticket Configurator + 120' Timer Dial
  // =========================================================================
  S['admin-buffet'] = {
    title: 'Khai báo vé buffet',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'quan-tri', roleLabel: 'Chủ quán · Quản lý',
        title: 'Khai báo vé buffet',
        sub: 'Giá theo đối tượng, thời gian ngồi và các nhóm món miễn phí.',
        beats: ['Người lớn, trẻ em, trẻ nhỏ 0 ₫', 'Giới hạn phút ngồi & ngừng gọi', 'Gắn nhóm món gọi Trong vé'],
        rule: 'Bật tại Thiết lập → Vé buffet',
      }, winShell('Thực đơn → Vé buffet → Thêm loại vé', `
        <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:22px;height:100%">
          <div style="display:flex;flex-direction:column;gap:14px">
            <div class="mv-card">
              <span style="font-size:12px;color:var(--subtle);font-weight:700">TÊN LOẠI VÉ</span>
              <div style="font-size:22px;font-weight:800;color:var(--ink);margin-top:4px" id="bfName">Buffet lẩu nướng 299</div>
            </div>
            <div class="mv-card" style="display:flex;flex-direction:column;gap:10px">
              <strong style="font-size:15px;color:var(--ink)">Bảng giá từng đối tượng</strong>
              ${[
                { n: 'Người lớn', p: '299.000 ₫', c: '#323dd1' },
                { n: 'Trẻ em dưới 1m3', p: '149.000 ₫', c: '#0f766e' },
                { n: 'Trẻ nhỏ dưới 1m (đếm đủ khách)', p: '0 ₫', c: '#b45309' },
              ].map((t, i) => `
                <div class="bf-tier" data-i="${i}" style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:12px;background:#f7f8fd;border:1px solid var(--line)">
                  <span style="font-weight:600;color:var(--ink);font-size:15px">${t.n}</span>
                  <strong class="tabular" style="font-size:17px;color:${t.c}">${t.p}</strong>
                </div>
              `).join('')}
            </div>
            <div class="mv-card">
              <strong style="font-size:15px;color:var(--ink);display:block;margin-bottom:10px">Nhóm món miễn phí Trong vé</strong>
              <div style="display:flex;flex-wrap:wrap;gap:9px">
                ${['Món nướng', 'Lẩu & rau', 'Hải sản', 'Tráng miệng'].map((c, i) => `
                  <span class="bf-cat mv-pill gray" data-i="${i}" style="padding:8px 14px;font-size:14px">${c}</span>
                `).join('')}
              </div>
            </div>
          </div>
          <!-- Animated Timer Dial -->
          <div class="mv-card" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px">
            <strong style="font-size:17px;color:var(--ink)">Giới hạn giờ ăn</strong>
            <div style="position:relative;width:240px;height:240px">
              <svg width="240" height="240" viewBox="0 0 240 240" style="transform:rotate(-90deg)">
                <circle cx="120" cy="120" r="96" fill="none" stroke="#e9ecf8" stroke-width="18"/>
                <circle id="bfArc" cx="120" cy="120" r="96" fill="none" stroke="#4652e0" stroke-width="18" stroke-linecap="round" stroke-dasharray="603" stroke-dashoffset="603"/>
                <circle id="bfCut" cx="120" cy="120" r="96" fill="none" stroke="#f59e0b" stroke-width="18" stroke-linecap="round" stroke-dasharray="603" stroke-dashoffset="603"/>
              </svg>
              <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">
                <strong id="bfMins" class="tabular" style="font-size:48px;font-weight:800;color:var(--ink)">0′</strong>
                <span style="font-size:13px;color:var(--subtle);font-weight:600">Ngưng món trước 20′</span>
              </div>
            </div>
            <div id="bfSaved" class="mv-btn" style="width:85%">Lưu loại vé</div>
          </div>
        </div>
      `));
      const tiers = el.querySelectorAll('.bf-tier');
      const cats = el.querySelectorAll('.bf-cat');
      const arc = el.querySelector('#bfArc');
      const cut = el.querySelector('#bfCut');
      return {
        update(p) {
          animBeats(el, p);
          tiers.forEach((t, i) => {
            const e = easeOutBack(seg(p, 0.08 + i * 0.08, 0.24 + i * 0.08));
            t.style.opacity = clamp(seg(p, 0.08 + i * 0.08, 0.16 + i * 0.08));
            t.style.transform = `translateX(${lerp(-20, 0, e)}px)`;
          });
          const dial = easeInOut(seg(p, 0.28, 0.62));
          arc.style.strokeDashoffset = 603 * (1 - dial * 0.92);
          cut.style.strokeDashoffset = 603 * (1 - Math.max(0, dial - 0.72) * 0.55);
          el.querySelector('#bfMins').textContent = `${Math.round(dial * 120)}′`;
          cats.forEach((c, i) => {
            const on = p >= 0.56 + i * 0.06;
            c.className = on ? 'bf-cat mv-pill indigo' : 'bf-cat mv-pill gray';
            c.textContent = on ? `✓ ${['Món nướng','Lẩu & rau','Hải sản','Tráng miệng'][i]}` : ['Món nướng','Lẩu & rau','Hải sản','Tráng miệng'][i];
          });
          const saved = p >= 0.86;
          const btn = el.querySelector('#bfSaved');
          btn.className = saved ? 'mv-btn teal' : 'mv-btn';
          btn.textContent = saved ? '✓ Đã lưu loại vé' : 'Lưu loại vé';
          moveCursor(p, [
            { t: 0.78, x: 1220, y: 550 },
            { t: 0.85, x: 1320, y: 650, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 5. ADMIN-TABLES-QR — Floor layout + live QR scan + Regenerate revoke
  // =========================================================================
  S['admin-tables-qr'] = {
    title: 'Sơ đồ bàn & mã QR',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'quan-tri', roleLabel: 'Chủ quán · Quản lý',
        title: 'Sơ đồ bàn & mã QR',
        sub: 'Tạo bàn theo từng khu và phát hành mã QR riêng cho từng bàn.',
        beats: ['Chia khu vực & đặt tên bàn', 'Tạo, in mã QR dán tại bàn', 'Đổi mã ngay khi lộ hoặc rách'],
        rule: 'Kiểm tra mã lạ dán đè mỗi ngày',
      }, winShell('Bàn → Sắp xếp bàn & Mã QR', `
        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:22px;height:100%">
          <div>
            <div style="font-size:13px;font-weight:700;color:var(--subtle);margin-bottom:10px">TẦNG TRỆT · PHÒNG LẠNH</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px">
              ${[1,2,3,4,5,6].map(n => `
                <div class="tb-card mv-card" data-n="${n}" style="height:130px;display:flex;flex-direction:column;justify-content:space-between;padding:16px;border-width:2px">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <strong style="font-size:18px;color:var(--ink)">Bàn ${n}</strong>
                    <span style="width:9px;height:9px;border-radius:50%;background:${n === 2 ? '#4652e0' : '#cbd2e6'}"></span>
                  </div>
                  <span style="font-size:12px;color:var(--subtle)">${n <= 4 ? 'Tầng trệt' : 'Phòng lạnh'} · QR sẵn sàng</span>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="mv-card" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;position:relative">
            <span class="mv-pill indigo" id="qrTag">Bàn 2 · Mã hiện hành</span>
            <div id="qrBox" style="position:relative;padding:18px;border-radius:20px;background:#fff;border:2px solid var(--line);box-shadow:var(--shadow-card)">
              <div id="qrOld">${qrGridSvg(1, 180)}</div>
              <div id="qrNew" style="position:absolute;inset:18px;opacity:0">${qrGridSvg(9, 180)}</div>
              <div id="qrLaser" style="position:absolute;left:12px;right:12px;height:3px;background:linear-gradient(90deg,transparent,#4652e0,transparent);top:20px;box-shadow:0 0 12px #4652e0"></div>
              <div id="qrRevoke" style="position:absolute;inset:0;border-radius:20px;background:rgba(190,18,60,0.12);display:flex;align-items:center;justify-content:center;opacity:0">
                <span style="padding:6px 12px;border-radius:999px;background:var(--rose);color:#fff;font-weight:800;font-size:13px">Mã cũ đã khóa</span>
              </div>
            </div>
            <button id="regenBtn" class="mv-btn soft">↻ Đổi mã QR mới</button>
          </div>
        </div>
      `));
      const tbs = el.querySelectorAll('.tb-card');
      return {
        update(p) {
          animBeats(el, p);
          tbs.forEach((t, i) => {
            const e = easeOutBack(seg(p, 0.05 + i * 0.05, 0.2 + i * 0.05));
            t.style.opacity = clamp(seg(p, 0.05 + i * 0.05, 0.14 + i * 0.05));
            t.style.transform = `scale(${lerp(0.85, 1, e)})`;
            t.style.borderColor = i === 1 && p > 0.25 ? '#4652e0' : '#dde1f0';
            t.style.background = i === 1 && p > 0.25 ? '#f2f4ff' : '#fff';
          });
          const laserY = 20 + ((Math.sin(p * Math.PI * 5) + 1) / 2) * 170;
          el.querySelector('#qrLaser').style.top = `${laserY}px`;
          const rev = p >= 0.56 && p < 0.72;
          const swapped = p >= 0.72;
          el.querySelector('#qrRevoke').style.opacity = rev ? 1 : 0;
          el.querySelector('#qrOld').style.opacity = swapped ? 0 : 1;
          el.querySelector('#qrNew').style.opacity = easeOut(seg(p, 0.72, 0.84));
          el.querySelector('#qrTag').textContent = swapped ? 'Bàn 2 · Đã đổi mã mới' : 'Bàn 2 · Mã hiện hành';
          el.querySelector('#qrTag').className = swapped ? 'mv-pill teal' : 'mv-pill indigo';
          moveCursor(p, [
            { t: 0.45, x: 1180, y: 500 },
            { t: 0.55, x: 1325, y: 635, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 6. STAFF-BOOKING — Live reservation timeline + conflict warning + seat
  // =========================================================================
  S['staff-booking'] = {
    title: 'Nhận đặt bàn trước',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'nhan-vien', roleLabel: 'Lễ tân · Phục vụ',
        title: 'Nhận đặt bàn trước',
        sub: 'Quản lý lịch hẹn gọi điện và khách tự đặt qua web.',
        beats: ['Nhắc tránh xếp trùng giờ', 'Nhận khách tự điền số người', 'Ẩn bớt số điện thoại bảo mật'],
      }, winShell('Đặt bàn · Lịch hôm nay', `
        <div style="display:flex;flex-direction:column;gap:16px">
          <div style="display:grid;grid-template-columns:120px repeat(4,1fr);font-size:13px;font-weight:700;color:var(--subtle)">
            <span>Bàn</span><span>18:00</span><span>19:00</span><span>20:00</span><span>21:00</span>
          </div>
          ${[
            { b: 'Bàn 1', name: 'Chị Lan · 4 khách', s: 12, w: 38, c: '#323dd1' },
            { b: 'Bàn 2', name: 'Anh Tuấn · 6 khách', s: 32, w: 38, c: '#0f766e' },
            { b: 'Bàn 3', name: 'Đoàn công ty · 10 khách', s: 52, w: 42, c: '#4f46e5' },
          ].map((r, i) => `
            <div style="display:grid;grid-template-columns:120px 1fr;align-items:center;height:78px">
              <strong style="font-size:16px;color:var(--ink)">${r.b}</strong>
              <div style="position:relative;height:62px;border-radius:14px;background:#f2f4fb;border:1px solid var(--line)">
                <div class="bk-bar" data-i="${i}" style="position:absolute;top:7px;bottom:7px;left:${r.s}%;width:${r.w}%;border-radius:10px;background:${r.c};color:#fff;padding:0 14px;display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:700;box-shadow:0 8px 18px -8px ${r.c}90">
                  <span>${r.name}</span>
                  <span style="opacity:.85;font-size:12px">••• 456</span>
                </div>
              </div>
            </div>
          `).join('')}
          <div id="bkConflict" class="mv-card" style="display:flex;align-items:center;justify-content:space-between;background:#fef3c7;border-color:#f5cf83;padding:16px 20px;margin-top:8px">
            <div style="display:flex;align-items:center;gap:12px">
              <span style="width:32px;height:32px;border-radius:10px;background:#f59e0b;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800">!</span>
              <div><strong style="font-size:15px;color:var(--warn)">Khách tới: Chị Lan (Bàn 1)</strong><span style="font-size:13px;color:var(--muted);display:block">Hệ thống tự điền 4 khách khi bấm nhận bàn</span></div>
            </div>
            <button id="bkAccept" class="mv-btn teal">Nhận khách</button>
          </div>
        </div>
      `));
      const bars = el.querySelectorAll('.bk-bar');
      return {
        update(p) {
          animBeats(el, p);
          bars.forEach((b, i) => {
            const e = easeOutBack(seg(p, 0.08 + i * 0.1, 0.28 + i * 0.1));
            b.style.opacity = clamp(seg(p, 0.08 + i * 0.1, 0.18 + i * 0.1));
            b.style.transform = `translateX(${lerp(-28, 0, e)}px) scaleX(${lerp(0.8, 1, e)})`;
          });
          const ok = p >= 0.72;
          const card = el.querySelector('#bkConflict');
          card.style.background = ok ? '#e4f6f4' : '#fef3c7';
          card.style.borderColor = ok ? '#9fe0d7' : '#f5cf83';
          const btn = el.querySelector('#bkAccept');
          btn.textContent = ok ? '✓ Đã xếp vào Bàn 1' : 'Nhận khách';
          moveCursor(p, [
            { t: 0.62, x: 1180, y: 420 },
            { t: 0.71, x: 1380, y: 590, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 7. STAFF-SHIFT-OPEN — Animated Vietnamese cash bills stacking & counting
  // =========================================================================
  S['staff-shift-open'] = {
    title: 'Đếm tiền & mở ca',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'nhan-vien', roleLabel: 'Thu ngân',
        title: 'Đếm tiền & mở ca',
        sub: 'Kiểm két đầu ca để mọi khoản thu, chi gắn chặt trách nhiệm.',
        beats: ['Đếm tiền thật đang có trong ngăn', 'Ghi rõ thu khác, chi khác, nộp két', 'Khóa ca theo người giữ tiền'],
      }, winShell('Tiền và ca → Mở ca sáng', `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:26px;height:100%;align-items:center">
          <div style="display:flex;flex-direction:column;gap:14px">
            ${[
              { lbl: '200.000 ₫', qty: '× 1', c: '#b45309' },
              { lbl: '100.000 ₫', qty: '× 2', c: '#0f766e' },
              { lbl: '50.000 ₫', qty: '× 2', c: '#be123c' },
            ].map((b, i) => `
              <div class="bill-note" data-i="${i}" style="height:98px;border-radius:16px;background:linear-gradient(125deg, ${b.c}16, ${b.c}2e);border:2px solid ${b.c}44;display:flex;align-items:center;justify-content:space-between;padding:0 24px;box-shadow:var(--shadow-card)">
                <strong class="tabular" style="font-size:28px;color:${b.c}">${b.lbl}</strong>
                <span style="padding:6px 14px;border-radius:999px;background:#fff;font-weight:800;font-size:16px;color:var(--ink)">${b.qty}</span>
              </div>
            `).join('')}
          </div>
          <div class="mv-card" style="padding:30px;text-align:center;display:flex;flex-direction:column;gap:18px;border-radius:20px">
            <span class="mv-pill indigo" style="align-self:center">Ngăn tiền · Quầy chính</span>
            <span style="font-size:14px;color:var(--subtle);font-weight:600">TIỀN ĐẦU CA ĐÃ ĐẾM</span>
            <strong id="shSum" class="tabular" style="font-size:52px;font-weight:800;color:var(--ink);letter-spacing:-0.02em">0 ₫</strong>
            <div id="shBtn" class="mv-btn" style="padding:14px;font-size:16px">Mở ca làm việc</div>
            <div id="shLock" style="font-size:13px;color:var(--teal);font-weight:700;opacity:0">✓ Ca đang mở · Người giữ két: Lan ca sáng</div>
          </div>
        </div>
      `));
      const notes = el.querySelectorAll('.bill-note');
      return {
        update(p) {
          animBeats(el, p);
          notes.forEach((n, i) => {
            const e = easeOutBack(seg(p, 0.08 + i * 0.14, 0.28 + i * 0.14));
            n.style.opacity = clamp(seg(p, 0.08 + i * 0.14, 0.16 + i * 0.14));
            n.style.transform = `translateX(${lerp(-40, 0, e)}px) rotate(${lerp(-4, 0, e)}deg)`;
          });
          const amt = lerp(0, 500000, easeOut(seg(p, 0.12, 0.56)));
          el.querySelector('#shSum').textContent = fmtVnd(amt);
          const open = p >= 0.72;
          const btn = el.querySelector('#shBtn');
          btn.className = open ? 'mv-btn teal' : 'mv-btn';
          btn.textContent = open ? '✓ Đã mở ca' : 'Mở ca làm việc';
          el.querySelector('#shLock').style.opacity = easeOut(seg(p, 0.74, 0.84));
          moveCursor(p, [
            { t: 0.62, x: 1120, y: 360 },
            { t: 0.71, x: 1295, y: 495, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 8. STAFF-OPEN-TABLE — Interactive floor map + cart + flying ticket to bếp
  // =========================================================================
  S['staff-open-table'] = {
    title: 'Mở bàn & gửi bếp nhanh',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'nhan-vien', roleLabel: 'Phục vụ',
        title: 'Mở bàn & gửi bếp nhanh',
        sub: 'Thao tác gọn ngay trên điện thoại, hỗ trợ chuyển, gộp, tách bill.',
        beats: ['Bàn có khách nổi xanh trực quan', 'Ghi chú dị ứng không bị cắt', 'Gửi phiếu thẳng tới màn Bếp'],
      }, `
        <div style="position:relative;display:flex;align-items:center;gap:48px">
          <div class="ui-phone">
            <div class="ui-phone-screen">
              <div class="ui-phone-head"><div><strong>Sơ đồ bàn</strong><span>Tầng trệt</span></div><span class="mv-pill indigo">4 bàn</span></div>
              <div class="ui-phone-body" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;align-content:start">
                ${[1,2,3,4].map(n => `
                  <div class="fl-tb mv-card" data-n="${n}" style="height:126px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;border-width:2px">
                    <strong style="font-size:15px">Bàn ${n}</strong>
                    <span class="fl-st" data-n="${n}" style="font-size:11px;color:var(--subtle)">Trống</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
          <div class="ui-phone">
            <div class="ui-phone-screen">
              <div class="ui-phone-head"><div><strong>Bàn 1</strong><span>4 khách</span></div><span class="mv-pill teal">Đang gọi</span></div>
              <div class="ui-phone-body">
                <div class="mv-card ot-item" data-i="0" style="padding:11px 12px;display:flex;justify-content:space-between"><div><strong style="font-size:13px">2× Phở bò</strong><span style="display:block;font-size:11px;color:var(--subtle)">Không hành</span></div><strong style="font-size:13px">120k</strong></div>
                <div class="mv-card ot-item" data-i="1" style="padding:11px 12px;display:flex;justify-content:space-between"><div><strong style="font-size:13px">1× Trà sữa</strong><span style="display:block;font-size:11px;color:var(--subtle)">Lớn · Ít đá</span></div><strong style="font-size:13px">35k</strong></div>
                <div id="otSend" class="mv-btn" style="margin-top:auto;width:100%">Gửi bếp · 155.000 ₫</div>
              </div>
            </div>
          </div>
          <div id="flyTicket" style="position:absolute;left:500px;top:400px;padding:10px 16px;border-radius:12px;background:var(--primary);color:#fff;font-weight:800;font-size:13px;box-shadow:0 14px 28px rgba(50,61,209,0.45);opacity:0;pointer-events:none">
            Phiếu Bàn 1 → Bếp ↗
          </div>
        </div>
      `);
      return {
        update(p) {
          animBeats(el, p);
          const sel = p >= 0.22;
          const b1 = el.querySelector('.fl-tb[data-n="1"]');
          b1.style.background = sel ? '#eef0ff' : '#fff';
          b1.style.borderColor = sel ? '#4652e0' : '#dde1f0';
          el.querySelector('.fl-st[data-n="1"]').textContent = sel ? '4 khách · 00:12′' : 'Trống';
          el.querySelectorAll('.ot-item').forEach((it, i) => {
            const e = easeOutBack(seg(p, 0.34 + i * 0.12, 0.48 + i * 0.12));
            it.style.opacity = clamp(seg(p, 0.34 + i * 0.12, 0.42 + i * 0.12));
            it.style.transform = `translateY(${lerp(18, 0, e)}px)`;
          });
          const sent = p >= 0.72;
          const btn = el.querySelector('#otSend');
          btn.className = sent ? 'mv-btn teal' : 'mv-btn';
          btn.textContent = sent ? '✓ Đã gửi bếp 3 món' : 'Gửi bếp · 155.000 ₫';
          const ft = el.querySelector('#flyTicket');
          const fp = seg(p, 0.72, 0.94);
          ft.style.opacity = fp > 0 && fp < 1 ? (1 - fp) : 0;
          ft.style.transform = `translate(${lerp(0, 260, easeOut(fp))}px, ${lerp(0, -180, easeOut(fp))}px) scale(${lerp(0.9, 1.08, fp)})`;
          moveCursor(p, [
            { t: 0.2, x: 750, y: 290, click: true },
            { t: 0.7, x: 1185, y: 690, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 9. STAFF-BUFFET-SELL — Sell buffet tickets + missing ticket warning!
  // =========================================================================
  S['staff-buffet-sell'] = {
    title: 'Bán vé buffet & theo dõi',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'nhan-vien', roleLabel: 'Phục vụ · Thu ngân',
        title: 'Bán vé buffet & theo dõi',
        sub: 'Tự tách món miễn phí trong vé và nhắc khi số vé ít hơn số khách.',
        beats: ['Bán vé theo đúng số khách thật', 'Món trong vé hiện nhãn 0 ₫', 'Tự cảnh báo Thiếu vé khi chưa đủ'],
        rule: 'Giờ ăn tính từ vé đầu tiên',
      }, winShell('Bàn 1 · Buffet lẩu nướng 299', `
        <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:20px;height:100%">
          <div style="display:flex;flex-direction:column;gap:12px">
            <div id="bfHead" class="mv-card" style="display:flex;align-items:center;justify-content:space-between;background:#f2f4ff;border-color:#c6cdff">
              <div><strong style="font-size:17px;color:var(--ink)">Buffet lẩu nướng 299</strong><span id="bfCount" style="display:block;font-size:13px;color:var(--muted)">5 khách · 4 vé · còn 118 phút</span></div>
              <span id="bfWarn" class="mv-pill warn">Thiếu 1 vé</span>
            </div>
            ${[
              { n: '2× Bò nướng lá lốt', t: 'Trong vé', c: 'teal' },
              { n: '1× Sườn nướng mật ong', t: 'Trong vé', c: 'teal' },
              { n: '2× Bia Hà Nội (ngoài vé)', t: '50.000 ₫', c: 'indigo' },
            ].map((it, i) => `
              <div class="mv-card bfs-it" data-i="${i}" style="display:flex;justify-content:space-between;align-items:center">
                <strong style="font-size:15px;color:var(--ink)">${it.n}</strong>
                <span class="mv-pill ${it.c}">${it.t}</span>
              </div>
            `).join('')}
          </div>
          <div class="mv-card" style="display:flex;flex-direction:column;justify-content:space-between;padding:20px">
            <div>
              <strong style="font-size:16px;color:var(--ink);display:block;margin-bottom:14px">Tạm tính bàn 1</strong>
              <div style="display:flex;justify-content:space-between;font-size:14px;padding:8px 0;border-bottom:1px solid #eef0f7"><span>3× Người lớn</span><strong class="tabular">897.000 ₫</strong></div>
              <div style="display:flex;justify-content:space-between;font-size:14px;padding:8px 0;border-bottom:1px solid #eef0f7"><span>1× Trẻ em dưới 1m3</span><strong class="tabular">149.000 ₫</strong></div>
              <div style="display:flex;justify-content:space-between;font-size:14px;padding:8px 0;border-bottom:1px solid #eef0f7"><span>2× Bia Hà Nội</span><strong class="tabular">50.000 ₫</strong></div>
              <div style="display:flex;justify-content:space-between;font-size:14px;padding:8px 0"><span>Món theo vé</span><strong class="tabular" style="color:var(--teal)">0 ₫</strong></div>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px">
                <span style="font-weight:700">Tổng</span>
                <strong id="bfTotal" class="tabular" style="font-size:28px;color:var(--ink)">1.096.000 ₫</strong>
              </div>
              <button id="addTicketBtn" class="mv-btn" style="width:100%">+ Bán thêm 1 vé</button>
            </div>
          </div>
        </div>
      `));
      return {
        update(p) {
          animBeats(el, p);
          el.querySelectorAll('.bfs-it').forEach((it, i) => {
            const e = easeOutBack(seg(p, 0.14 + i * 0.12, 0.3 + i * 0.12));
            it.style.opacity = clamp(seg(p, 0.14 + i * 0.12, 0.22 + i * 0.12));
            it.style.transform = `translateX(${lerp(-18, 0, e)}px)`;
          });
          const fixed = p >= 0.72;
          const warn = el.querySelector('#bfWarn');
          warn.className = fixed ? 'mv-pill teal' : 'mv-pill warn';
          warn.textContent = fixed ? '✓ Đủ 5/5 vé' : 'Thiếu 1 vé';
          warn.style.transform = !fixed && p > 0.35 ? `scale(${1 + Math.sin(p * Math.PI * 10) * 0.05})` : 'scale(1)';
          el.querySelector('#bfCount').textContent = fixed ? '5 khách · 5 vé · còn 118 phút' : '5 khách · 4 vé · còn 118 phút';
          el.querySelector('#bfTotal').textContent = fixed ? '1.395.000 ₫' : '1.096.000 ₫';
          el.querySelector('#addTicketBtn').textContent = fixed ? '✓ Đã bổ sung vé' : '+ Bán thêm 1 vé';
          el.querySelector('#addTicketBtn').className = fixed ? 'mv-btn teal' : 'mv-btn';
          moveCursor(p, [
            { t: 0.62, x: 1180, y: 490 },
            { t: 0.71, x: 1320, y: 635, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 10. STAFF-BUFFET-TIME — Countdown alerts + "+30 phút" manager extension
  // =========================================================================
  S['staff-buffet-time'] = {
    title: 'Nhắc giờ & thêm giờ ăn',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'nhan-vien', roleLabel: 'Quản lý · Phục vụ',
        title: 'Nhắc giờ & thêm giờ ăn',
        sub: 'Lọc bàn sắp hết giờ và kiểm soát việc thêm giờ ăn qua nhật ký.',
        beats: ['Lọc nhanh bàn sắp hết / hết giờ', 'Hết giờ khóa món vé, giữ đồ uống', 'Thêm giờ kèm lý do, lưu nhật ký'],
      }, winShell('Bàn → Bộ lọc Sắp hết giờ', `
        <div style="display:flex;flex-direction:column;gap:14px">
          <div style="display:flex;gap:10px">
            <span class="mv-pill gray">Tất cả 8</span>
            <span class="mv-pill warn" id="ftChip">● Sắp hết giờ 2</span>
            <span class="mv-pill rose">Hết giờ 1</span>
          </div>
          ${[
            { b: 'Bàn 1', pct: 86, t: 'Còn 14 phút', c: '#f59e0b', st: 'Sắp hết' },
            { b: 'Bàn 4', pct: 98, t: 'Đã hết giờ', c: '#be123c', st: 'Ngừng món vé' },
            { b: 'Bàn 6', pct: 54, t: 'Còn 55 phút', c: '#4652e0', st: 'Đang ăn' },
          ].map((r, i) => `
            <div class="mv-card ft-row" data-i="${i}" style="display:flex;flex-direction:column;gap:10px">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <strong style="font-size:17px;color:var(--ink)">${r.b} · Buffet 299</strong>
                <span class="mv-pill" id="ftSt${i}" style="background:${r.c}1c;color:${r.c}">${r.st}</span>
              </div>
              <div style="height:12px;border-radius:999px;background:#edf0fa;overflow:hidden">
                <div id="ftBar${i}" style="height:100%;width:10%;background:${r.c};border-radius:999px"></div>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted)">
                <span id="ftTxt${i}">${r.t}</span>
                ${i === 1 ? '<span id="ftExtBtn" style="color:var(--primary-logo);font-weight:700">Quản lý: + Thêm giờ</span>' : '<span>Đồ uống vẫn gọi bình thường</span>'}
              </div>
            </div>
          `).join('')}
          <div id="ftAudit" class="mv-card" style="background:#f0fdfb;border-color:#9fe0d7;opacity:0;padding:12px 16px;font-size:14px;color:var(--teal);font-weight:700">
            ✓ Đã ghi nhật ký: Quản lý thêm 30 phút cho Bàn 4 (Lý do: Khách chờ nướng)
          </div>
        </div>
      `));
      return {
        update(p) {
          animBeats(el, p);
          const ext = p >= 0.72;
          [86, ext ? 72 : 98, 54].forEach((target, i) => {
            el.querySelector(`#ftBar${i}`).style.width = `${lerp(18, target, easeOut(seg(p, 0.08 + i * 0.08, 0.42 + i * 0.08)))}%`;
          });
          if (ext) {
            el.querySelector('#ftBar1').style.background = '#0f766e';
            el.querySelector('#ftSt1').textContent = 'Đã thêm +30′';
            el.querySelector('#ftSt1').style.background = '#e4f6f4';
            el.querySelector('#ftSt1').style.color = '#0f766e';
            el.querySelector('#ftTxt1').textContent = 'Còn 30 phút';
          } else {
            el.querySelector('#ftBar1').style.background = '#be123c';
            el.querySelector('#ftSt1').textContent = 'Ngừng món vé';
            el.querySelector('#ftSt1').style.background = '#ffe4ea';
            el.querySelector('#ftSt1').style.color = '#be123c';
            el.querySelector('#ftTxt1').textContent = 'Đã hết giờ';
          }
          el.querySelector('#ftAudit').style.opacity = easeOut(seg(p, 0.72, 0.84));
          moveCursor(p, [
            { t: 0.62, x: 1180, y: 380 },
            { t: 0.71, x: 1365, y: 405, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 11. STAFF-KITCHEN — Real 3-column animated Kanban board!
  // =========================================================================
  S['staff-kitchen'] = {
    title: 'Màn hình Bếp 3 cột',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'bep', roleLabel: 'Bếp & Bar',
        title: 'Màn hình Bếp 3 cột',
        sub: 'Tách riêng Bếp / Bar để làm đúng khu, cập nhật món tức thì.',
        beats: ['Mới gọi → Đang nấu → Chờ mang ra', 'Lọc riêng quầy Bếp hoặc quầy Bar', 'Hoàn tác trong 2 phút nếu bấm nhầm'],
      }, winShell('Màn hình Bếp · Tất cả / Bar / Bếp', `
        <div style="display:flex;flex-direction:column;height:100%;gap:16px">
          <div style="display:flex;gap:8px;align-items:center">
            <span class="mv-pill indigo">Tất cả 3</span>
            <span class="mv-pill gray">Bếp 2</span>
            <span class="mv-pill gray">Bar 1</span>
            <span id="kUndo" class="mv-pill warn" style="margin-left:auto;opacity:0">↺ Hoàn tác khả dụng (1:52)</span>
          </div>
          <div style="flex:1;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;position:relative">
            ${[
              { t: 'Mới gọi', c: '#4652e0' },
              { t: 'Đang nấu', c: '#b45309' },
              { t: 'Chờ mang ra', c: '#0f766e' },
            ].map(col => `
              <div style="border-radius:16px;background:#f2f4fb;padding:14px;display:flex;flex-direction:column;gap:10px;border:1px solid var(--line)">
                <div style="display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:15px;color:${col.c}">
                  <span>${col.t}</span><span style="width:9px;height:9px;border-radius:50%;background:${col.c}"></span>
                </div>
              </div>
            `).join('')}

            <!-- Live animated tickets moving smoothly across columns! -->
            <div id="kt1" class="mv-card" style="position:absolute;top:56px;left:16px;width:258px;border-left:4px solid #4652e0;padding:14px">
              <div style="display:flex;justify-content:space-between"><strong>Bàn 1</strong><span class="mv-pill indigo" style="font-size:11px">Bếp</span></div>
              <div style="font-size:14px;margin-top:8px;font-weight:600">2× Bò nướng lá lốt</div>
              <div style="font-size:12px;color:var(--subtle);margin-top:2px">1× Sườn nướng mật ong</div>
              <div id="kt1Btn" class="mv-btn soft" style="width:100%;margin-top:12px;padding:7px;font-size:12px">Nấu cả phiếu</div>
            </div>
            <div id="kt2" class="mv-card" style="position:absolute;top:210px;left:16px;width:258px;border-left:4px solid #0f766e;padding:14px">
              <div style="display:flex;justify-content:space-between"><strong>Bàn 3</strong><span class="mv-pill teal" style="font-size:11px">Bar</span></div>
              <div style="font-size:14px;margin-top:8px;font-weight:600">2× Trà sữa ô long</div>
              <div style="font-size:12px;color:var(--subtle);margin-top:2px">Ít đá · size lớn</div>
            </div>
          </div>
        </div>
      `));
      return {
        update(p) {
          animBeats(el, p);
          const colW = 307;
          // Ticket 1 glides col 0 -> col 1 -> col 2
          const m1 = easeInOut(seg(p, 0.25, 0.42));
          const m2 = easeInOut(seg(p, 0.60, 0.78));
          const x1 = 16 + m1 * colW + m2 * colW;
          const kt1 = el.querySelector('#kt1');
          kt1.style.left = `${x1}px`;
          kt1.style.borderLeftColor = m2 > 0.5 ? '#0f766e' : m1 > 0.5 ? '#b45309' : '#4652e0';
          el.querySelector('#kt1Btn').textContent = m2 > 0.5 ? '✓ Sẵn sàng mang ra' : m1 > 0.5 ? 'Nấu xong →' : 'Nấu cả phiếu';
          // Ticket 2 glides col 0 -> col 1
          const m3 = easeInOut(seg(p, 0.45, 0.64));
          el.querySelector('#kt2').style.left = `${16 + m3 * colW}px`;
          el.querySelector('#kUndo').style.opacity = easeOut(seg(p, 0.74, 0.84));
          moveCursor(p, [
            { t: 0.24, x: 750, y: 375, click: true },
            { t: 0.59, x: 1055, y: 375, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 12. STAFF-VOID-APPROVE — Request flying to Manager + no self-approve rule
  // =========================================================================
  S['staff-void-approve'] = {
    title: 'Xin hủy & duyệt hủy món',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'nhan-vien', roleLabel: 'Phục vụ · Quản lý',
        title: 'Xin hủy & duyệt hủy món',
        sub: 'Không tự xóa món đã gửi bếp, kiểm soát hao hụt minh bạch.',
        beats: ['Phục vụ gửi yêu cầu kèm lý do', 'Chưa nấu: bếp/QL · Đã nấu: QL/Chủ', 'Chặn người xin tự duyệt cho mình'],
        rule: 'Người xin không tự duyệt được',
      }, winShell('Quy trình Duyệt hủy món', `
        <div style="display:grid;grid-template-columns:1fr 90px 1fr;align-items:center;height:100%;gap:10px">
          <div class="mv-card" style="padding:20px;display:flex;flex-direction:column;gap:12px">
            <span class="mv-pill indigo" style="align-self:flex-start">Phục vụ · Xin hủy</span>
            <strong style="font-size:18px">1× Sườn nướng mật ong</strong>
            <div style="padding:10px 12px;border-radius:10px;background:#f7f8fd;font-size:13px;color:var(--muted)">Lý do: <b>Khách báo đổi món</b></div>
            <span class="mv-pill warn">Trạng thái: Đang nấu</span>
            <div id="vdSend" class="mv-btn soft">Gửi yêu cầu hủy</div>
          </div>
          <div style="text-align:center;font-size:32px;color:var(--primary);font-weight:800" id="vdArrow">→</div>
          <div class="mv-card" id="vdRight" style="padding:20px;display:flex;flex-direction:column;gap:12px;border-color:#c7ccfc">
            <span class="mv-pill teal" style="align-self:flex-start">Quản lý · Cần duyệt</span>
            <strong style="font-size:18px">Bàn 1 · 1× Sườn nướng</strong>
            <span style="font-size:13px;color:var(--rose);font-weight:600">⚠ Món đã nấu: hủy sẽ ghi hao hụt</span>
            <div style="display:flex;gap:10px;margin-top:8px">
              <div id="vdOk" class="mv-btn danger" style="flex:1;padding:10px">Cho hủy</div>
              <div class="mv-btn soft" style="flex:1;padding:10px">Không hủy</div>
            </div>
            <div id="vdDone" style="padding:10px 12px;border-radius:10px;background:#ffe4ea;color:var(--rose);font-size:13px;font-weight:700;opacity:0">
              ✓ Đã hủy &amp; lưu vào sổ hao hụt
            </div>
          </div>
        </div>
      `));
      return {
        update(p) {
          animBeats(el, p);
          el.querySelector('#vdArrow').style.transform = `translateX(${Math.sin(p * Math.PI * 8) * 6}px)`;
          el.querySelector('#vdRight').style.opacity = easeOut(seg(p, 0.25, 0.42));
          el.querySelector('#vdDone').style.opacity = easeOut(seg(p, 0.72, 0.82));
          el.querySelector('#vdSend').textContent = p >= 0.3 ? '✓ Đã gửi chờ duyệt' : 'Gửi yêu cầu hủy';
          moveCursor(p, [
            { t: 0.26, x: 760, y: 505, click: true },
            { t: 0.7, x: 1175, y: 490, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 13. GUEST-QR-ORDER — Phone QR laser scan -> tap dishes -> waiting ring
  // =========================================================================
  S['guest-qr-order'] = {
    title: 'Quét QR & tự gọi món',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'khach-hang', roleLabel: 'Khách hàng · QR',
        title: 'Quét QR & tự gọi món',
        sub: 'Không cần cài app, không đăng nhập, không bao giờ hỏi thẻ.',
        beats: ['Quét mã tại bàn xem ảnh & giá', 'Thêm món, chọn cỡ, ghi chú', 'Lượt đầu chờ nhân viên xác nhận'],
      }, `
        <div style="display:flex;align-items:center;gap:42px">
          <div class="ui-phone">
            <div class="ui-phone-screen">
              <div class="ui-phone-head"><div><strong>Quét mã Bàn 1</strong><span>Không cần cài app</span></div></div>
              <div class="ui-phone-body" style="align-items:center;justify-content:center;position:relative">
                <div style="padding:18px;border-radius:20px;background:#fff;border:2px solid #c6ccfc;position:relative">
                  ${qrGridSvg(3, 180)}
                  <div id="gqLaser" style="position:absolute;left:10px;right:10px;height:3px;background:#4652e0;box-shadow:0 0 14px #4652e0;top:24px"></div>
                </div>
                <span class="mv-pill indigo" style="margin-top:16px">Mở thực đơn tức thì</span>
              </div>
            </div>
          </div>
          <div class="ui-phone">
            <div class="ui-phone-screen">
              <div class="ui-phone-head"><div><strong>Bàn 1</strong><span>Quán Omnistock</span></div><span class="mv-pill teal">Đã mở</span></div>
              <div class="ui-phone-body">
                ${[
                  { n: 'Phở bò tái', p: '50.000 ₫' },
                  { n: 'Bún chả Hà Nội', p: '45.000 ₫' },
                  { n: 'Trà đào cam sả', p: '30.000 ₫' },
                ].map((m, i) => `
                  <div class="mv-card gq-it" data-i="${i}" style="padding:12px;display:flex;justify-content:space-between;align-items:center">
                    <div><strong style="font-size:13px">${m.n}</strong><span style="display:block;font-size:12px;color:var(--primary-logo);font-weight:700">${m.p}</span></div>
                    <span class="gq-plus" data-i="${i}" style="width:28px;height:28px;border-radius:9px;background:var(--primary-soft);color:var(--primary-logo);font-weight:800;display:flex;align-items:center;justify-content:center">+</span>
                  </div>
                `).join('')}
                <div id="gqWait" class="mv-card" style="margin-top:auto;background:#fef3c7;border-color:#f5cf83;padding:12px;text-align:center;font-size:12px;font-weight:700;color:var(--warn);opacity:0">
                  ⏳ Chờ nhân viên xác nhận bàn
                </div>
                <div id="gqBtn" class="mv-btn" style="width:100%">Gửi cho quán · 125.000 ₫</div>
              </div>
            </div>
          </div>
        </div>
      `);
      return {
        update(p) {
          animBeats(el, p);
          el.querySelector('#gqLaser').style.top = `${24 + ((Math.sin(p * Math.PI * 6) + 1) / 2) * 168}px`;
          el.querySelectorAll('.gq-plus').forEach((pl, i) => {
            const on = p >= 0.3 + i * 0.1;
            pl.style.background = on ? '#4652e0' : '#e8eafe';
            pl.style.color = on ? '#fff' : '#323dd1';
            pl.textContent = on ? '✓' : '+';
          });
          const sent = p >= 0.68;
          el.querySelector('#gqWait').style.opacity = sent ? 1 : 0;
          el.querySelector('#gqBtn').textContent = sent ? 'Đã gửi · chờ xác nhận' : 'Gửi cho quán · 125.000 ₫';
          el.querySelector('#gqBtn').className = sent ? 'mv-btn soft' : 'mv-btn';
          moveCursor(p, [
            { t: 0.29, x: 1235, y: 295, click: true },
            { t: 0.4, x: 1235, y: 375, click: true },
            { t: 0.67, x: 1125, y: 695, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 14. GUEST-CONFIRM-SERVICE — Wireless pulse Staff Desktop -> Guest Phone!
  // =========================================================================
  S['guest-confirm-service'] = {
    title: 'Xác nhận & gọi thêm tức thì',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'khach-hang', roleLabel: 'Nhân viên & Khách',
        title: 'Xác nhận & gọi thêm tức thì',
        sub: 'Xác nhận đúng khách ngồi bàn, từ lượt sau gọi thẳng xuống bếp.',
        beats: ['Nhân viên bấm Mở bàn, gửi bếp', 'Khách xem tiến độ từng món sống', 'Nút Gọi nhân viên & Xin tính tiền'],
      }, `
        <div style="display:flex;align-items:center;gap:28px;position:relative;width:100%;justify-content:center">
          ${winShell('Bàn → Khách đang chờ', `
            <div style="display:flex;flex-direction:column;gap:14px">
              <div class="mv-card" style="padding:18px;border:2px solid #c5ccfc;background:#f5f7ff">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                  <strong style="font-size:18px">Bàn 1 · Lượt mới từ QR</strong>
                  <span id="gcSt" class="mv-pill warn">Chờ duyệt</span>
                </div>
                <div style="font-size:14px;color:var(--muted);margin-bottom:14px">1× Phở bò tái (Không hành) · 50.000 ₫</div>
                <div style="display:flex;gap:10px">
                  <div id="gcConfirm" class="mv-btn">Mở bàn, gửi bếp</div>
                  <div class="mv-btn soft">Không nhận</div>
                </div>
              </div>
              <div id="gcAuto" class="mv-card" style="opacity:0;background:#e4f6f4;border-color:#9fe0d7;font-size:14px;color:var(--teal);font-weight:700">
                ✓ Điện thoại Bàn 1 đã xác nhận — lượt sau tự gửi thẳng xuống bếp
              </div>
            </div>
          `, 'width:580px;height:420px')}

          <div class="ui-phone">
            <div class="ui-phone-screen">
              <div class="ui-phone-head"><div><strong>Bàn 1</strong><span>Đã gọi</span></div><span class="mv-pill indigo" style="font-size:11px">Gọi NV</span></div>
              <div class="ui-phone-body">
                <div class="mv-card" style="padding:14px">
                  <div style="display:flex;justify-content:space-between"><strong style="font-size:14px">Phở bò tái</strong><strong style="font-size:14px">50k</strong></div>
                  <div style="display:flex;gap:6px;margin-top:12px">
                    <span id="pg1" style="flex:1;height:6px;border-radius:999px;background:#4652e0"></span>
                    <span id="pg2" style="flex:1;height:6px;border-radius:999px;background:#e2e6f3"></span>
                    <span id="pg3" style="flex:1;height:6px;border-radius:999px;background:#e2e6f3"></span>
                  </div>
                  <span id="pgLbl" style="display:block;font-size:12px;color:var(--primary-logo);font-weight:700;margin-top:8px">Chờ bếp</span>
                </div>
                <div id="gcPay" class="mv-btn soft" style="margin-top:auto;width:100%">Xin tính tiền</div>
              </div>
            </div>
          </div>
          <div id="gcBeam" style="position:absolute;left:580px;top:310px;width:14px;height:14px;border-radius:50%;background:#10b981;box-shadow:0 0 18px #10b981;opacity:0"></div>
        </div>
      `);
      return {
        update(p) {
          animBeats(el, p);
          const ok = p >= 0.36;
          el.querySelector('#gcSt').className = ok ? 'mv-pill teal' : 'mv-pill warn';
          el.querySelector('#gcSt').textContent = ok ? 'Đã gửi bếp' : 'Chờ duyệt';
          el.querySelector('#gcConfirm').textContent = ok ? '✓ Đã xác nhận' : 'Mở bàn, gửi bếp';
          el.querySelector('#gcConfirm').className = ok ? 'mv-btn teal' : 'mv-btn';
          el.querySelector('#gcAuto').style.opacity = easeOut(seg(p, 0.38, 0.5));
          const bp = seg(p, 0.36, 0.56);
          const beam = el.querySelector('#gcBeam');
          beam.style.opacity = bp > 0 && bp < 1 ? 1 : 0;
          beam.style.left = `${lerp(580, 740, easeOut(bp))}px`;
          const step2 = p >= 0.58, step3 = p >= 0.78;
          el.querySelector('#pg2').style.background = step2 ? '#4652e0' : '#e2e6f3';
          el.querySelector('#pg3').style.background = step3 ? '#0f766e' : '#e2e6f3';
          el.querySelector('#pgLbl').textContent = step3 ? '✓ Đã mang ra bàn' : step2 ? 'Đang nấu...' : 'Chờ bếp';
          el.querySelector('#gcPay').className = p >= 0.84 ? 'mv-btn' : 'mv-btn soft';
          moveCursor(p, [
            { t: 0.35, x: 740, y: 405, click: true },
            { t: 0.83, x: 1320, y: 690, click: true },
          ]);
        },
      };
    },
  };

  // =========================================================================
  // 15. GUEST-BUFFET — Live countdown ticking + free "Trong vé" tap pops
  // =========================================================================
  S['guest-buffet'] = {
    title: 'Khách tự gọi món buffet',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'khach-hang', roleLabel: 'Khách ăn buffet',
        title: 'Khách tự gọi món buffet',
        sub: 'Thấy rõ gói vé đang dùng, đồng hồ đếm ngược và món Trong vé.',
        beats: ['Hiển thị gói vé & phút còn lại', 'Chạm + gọi nhanh món Trong vé', 'Đồ uống ngoài vé ghi giá rõ ràng'],
      }, `
        <div class="ui-phone" style="width:360px;height:660px">
          <div class="ui-phone-screen">
            <div class="ui-phone-head"><div><strong>Bàn 1</strong><span>Lẩu nướng Cô Ba</span></div><span class="mv-pill indigo">Gọi NV</span></div>
            <div style="margin:12px 14px 0;padding:10px 14px;border-radius:12px;background:var(--primary-soft);color:var(--primary-logo);font-weight:800;font-size:13px;display:flex;justify-content:space-between">
              <span>Buffet 299</span><span id="gbClock" class="tabular">119:45</span>
            </div>
            <div class="ui-phone-body">
              ${[
                { n: 'Bò nướng lá lốt', t: 'Trong vé', c: 'var(--teal)' },
                { n: 'Sườn nướng mật ong', t: 'Trong vé', c: 'var(--teal)' },
                { n: 'Lẩu thái chua cay', t: 'Trong vé', c: 'var(--teal)' },
                { n: 'Bia Hà Nội', t: '25.000 ₫', c: 'var(--ink)' },
              ].map((m, i) => `
                <div class="mv-card" style="padding:12px 14px;display:flex;justify-content:space-between;align-items:center">
                  <div><strong style="font-size:14px">${m.n}</strong><span style="display:block;font-size:12px;font-weight:700;color:${m.c}">${m.t}</span></div>
                  <span class="gb-add" data-i="${i}" style="width:32px;height:32px;border-radius:10px;background:var(--primary-soft);color:var(--primary-logo);font-weight:800;display:flex;align-items:center;justify-content:center;font-size:17px">+</span>
                </div>
              `).join('')}
              <div id="gbCart" class="mv-btn teal" style="margin-top:auto;width:100%">Đã chọn 0 món Trong vé</div>
            </div>
          </div>
        </div>
      `);
      return {
        update(p) {
          animBeats(el, p);
          const secLeft = Math.max(0, Math.round(7185 - p * 95));
          el.querySelector('#gbClock').textContent = `${Math.floor(secLeft / 60)}:${String(secLeft % 60).padStart(2, '0')}`;
          let count = 0;
          el.querySelectorAll('.gb-add').forEach((b, i) => {
            if (i < 3 && p >= 0.25 + i * 0.16) {
              count++;
              b.style.background = '#0f766e';
              b.style.color = '#fff';
              b.textContent = '✓';
            } else {
              b.style.background = '#e8eafe';
              b.style.color = '#323dd1';
              b.textContent = '+';
            }
          });
          el.querySelector('#gbCart').textContent = `Đã chọn ${count} món Trong vé · 0 ₫`;
        },
      };
    },
  };

  // =========================================================================
  // 16. GUEST-BILL-CHECK — Discrepancy report bypasses staff -> Owner inbox!
  // =========================================================================
  S['guest-bill-check'] = {
    title: 'Kiểm bill & báo bill sai',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'khach-hang', roleLabel: 'Bảo vệ khách & chủ',
        title: 'Kiểm bill & báo bill sai',
        sub: 'Số tiền gốc trên máy hiện ngay trên điện thoại của khách.',
        beats: ['Xem lại tới 2 giờ sau đóng bàn', 'Gửi báo cáo riêng tới Chủ quán', 'Không đi qua nhân viên / quản lý'],
        rule: 'Mỗi hóa đơn được báo một lần',
      }, `
        <div style="display:flex;align-items:center;gap:40px;position:relative">
          <div class="ui-phone" style="height:600px">
            <div class="ui-phone-screen">
              <div class="ui-phone-head"><div><strong>Bill Bàn 1</strong><span>Số trong máy</span></div></div>
              <div class="ui-phone-body">
                <div class="mv-card" style="text-align:center;padding:18px">
                  <span style="font-size:12px;color:var(--subtle)">SỐ TIỀN TRONG HỆ THỐNG</span>
                  <strong class="tabular" style="display:block;font-size:32px;color:var(--ink);margin-top:4px">349.000 ₫</strong>
                </div>
                <div class="mv-card" style="background:#ffe4ea;border-color:#f8bcc7;padding:12px;font-size:13px;color:var(--rose);font-weight:700">
                  Khách báo bị đòi: 399.000 ₫
                </div>
                <div id="gbcSend" class="mv-btn danger" style="margin-top:auto;width:100%">Bill này sai? Báo chủ quán</div>
              </div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:24px;width:360px">
            <div class="mv-card" style="opacity:0.45;display:flex;align-items:center;gap:12px;padding:14px 18px">
              <span style="font-size:20px">🚫</span><div><strong>Nhân viên / Quản lý</strong><span style="display:block;font-size:12px;color:var(--subtle)">Không nhìn thấy lời báo</span></div>
            </div>
            <div id="gbcOwner" class="mv-card" style="border:2px solid #c5ccfc;padding:20px;display:flex;align-items:center;gap:14px">
              <div style="width:44px;height:44px;border-radius:14px;background:var(--primary-soft);color:var(--primary-logo);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px">CQ</div>
              <div><strong style="font-size:16px;color:var(--ink)">Hộp Cảnh báo Chủ quán</strong><span id="gbcMsg" style="display:block;font-size:13px;color:var(--muted)">Chưa có tin mới</span></div>
            </div>
          </div>
        </div>
      `);
      return {
        update(p) {
          animBeats(el, p);
          const sent = p >= 0.56;
          el.querySelector('#gbcSend').textContent = sent ? '✓ Đã báo riêng Chủ quán' : 'Bill này sai? Báo chủ quán';
          el.querySelector('#gbcOwner').style.borderColor = sent ? '#be123c' : '#c5ccfc';
          el.querySelector('#gbcOwner').style.background = sent ? '#fff5f7' : '#fff';
          el.querySelector('#gbcMsg').textContent = sent ? '● Khách báo Bàn 1: 349k vs 399k!' : 'Chưa có tin mới';
          el.querySelector('#gbcMsg').style.color = sent ? '#be123c' : '#52597d';
          moveCursor(p, [{ t: 0.55, x: 830, y: 655, click: true }]);
        },
      };
    },
  };

  // =========================================================================
  // 17. CASHIER-PAY-CLOSE — Change calc + Buffet shortage + Blind close count!
  // =========================================================================
  S['cashier-pay-close'] = {
    title: 'Thu tiền, đóng bàn & chốt ca',
    mount(el) {
      el.innerHTML = layoutInfo({
        role: 'nhan-vien', roleLabel: 'Thu ngân',
        title: 'Thu tiền, đóng bàn & chốt ca',
        sub: 'Tự tính tiền thối, chặn thiếu vé và giấu số phải có khi đếm két.',
        beats: ['Thu tiền mặt, tự tính tiền thối', 'Thiếu vé buffet phải chọn lý do', 'Đếm xong mới hiện số phải có'],
        rule: 'Chưa hỗ trợ chuyển khoản',
      }, winShell('Thanh toán & Đóng ca khách quan', `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:22px;height:100%">
          <div class="mv-card" style="display:flex;flex-direction:column;gap:14px;padding:22px">
            <span class="mv-pill teal" style="align-self:flex-start">Bước 1 · Thu tiền mặt</span>
            <div style="display:flex;justify-content:space-between;font-size:15px"><span>Cần thu</span><strong class="tabular">349.000 ₫</strong></div>
            <div style="display:flex;justify-content:space-between;font-size:15px"><span>Khách đưa</span><strong class="tabular" style="color:var(--primary-logo)">500.000 ₫</strong></div>
            <div style="padding:14px;border-radius:14px;background:var(--primary-soft);display:flex;justify-content:space-between;align-items:center">
              <span style="font-weight:700;color:var(--primary-logo)">Tiền thối lại</span>
              <strong id="cpChange" class="tabular" style="font-size:26px;color:var(--ink)">0 ₫</strong>
            </div>
            <div id="cpWarn" class="mv-pill warn" style="align-self:flex-start;opacity:0">! Thiếu vé buffet: Đã ghi lý do trước đóng bàn</div>
          </div>

          <div class="mv-card" style="display:flex;flex-direction:column;gap:14px;padding:22px">
            <span class="mv-pill indigo" style="align-self:flex-start">Bước 2 · Đếm két cuối ca</span>
            <div style="display:flex;justify-content:space-between;font-size:15px"><span>Số đếm thực tế</span><strong id="cpCount" class="tabular">0 ₫</strong></div>
            <div id="cpReveal" style="padding:16px;border-radius:14px;background:#fef3c7;border:1px solid #f5cf83;opacity:0">
              <div style="display:flex;justify-content:space-between;font-size:14px"><span>Số phải có (hiện sau đếm)</span><strong class="tabular">600.000 ₫</strong></div>
              <div style="display:flex;justify-content:space-between;font-size:18px;margin-top:8px;color:var(--warn)"><strong>Kết quả ca</strong><strong class="tabular">Thiếu 5.000 ₫</strong></div>
            </div>
            <button id="cpBtn" class="mv-btn" style="margin-top:auto">Đã đếm, đóng ca</button>
          </div>
        </div>
      `));
      return {
        update(p) {
          animBeats(el, p);
          el.querySelector('#cpChange').textContent = fmtVnd(lerp(0, 151000, easeOut(seg(p, 0.12, 0.34))));
          el.querySelector('#cpWarn').style.opacity = easeOut(seg(p, 0.36, 0.48));
          el.querySelector('#cpCount').textContent = fmtVnd(lerp(0, 595000, easeOut(seg(p, 0.5, 0.68))));
          const closed = p >= 0.74;
          el.querySelector('#cpReveal').style.opacity = easeOut(seg(p, 0.74, 0.86));
          el.querySelector('#cpBtn').textContent = closed ? '✓ Đã chốt ca' : 'Đã đếm, đóng ca';
          el.querySelector('#cpBtn').className = closed ? 'mv-btn teal' : 'mv-btn';
          moveCursor(p, [{ t: 0.73, x: 1320, y: 585, click: true }]);
        },
      };
    },
  };

  // =========================================================================
  // 18. ADMIN-MONITOR-AUDIT — Revenue counter + hourly bars + immutable log
  // =========================================================================
  S['admin-monitor-audit'] = {
    title: 'Theo dõi, cảnh báo & nhật ký',
    mount(el) {
      const bars = [25, 42, 68, 96, 78, 54, 88, 60];
      el.innerHTML = layoutInfo({
        role: 'quan-tri', roleLabel: 'Chủ quán',
        title: 'Theo dõi, cảnh báo & nhật ký',
        sub: 'Tổng hợp doanh thu, giờ cao điểm và mọi thao tác bất thường.',
        beats: ['Doanh thu & giờ đông trong ngày', 'Cảnh báo tự động mọi lệch lạc', 'Nhật ký vĩnh viễn không ai sửa, xóa'],
      }, winShell('Trong ngày · Cảnh báo & Nhật ký bất biến', `
        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:20px;height:100%">
          <div style="display:flex;flex-direction:column;gap:14px">
            <div class="mv-card" style="padding:20px">
              <span style="font-size:12px;color:var(--subtle);font-weight:700">DOANH THU HÔM NAY</span>
              <strong id="amRev" class="tabular" style="display:block;font-size:40px;color:var(--ink);margin:4px 0 18px">0 ₫</strong>
              <div style="display:flex;align-items:flex-end;gap:12px;height:180px;padding:0 6px">
                ${bars.map((h, i) => `
                  <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end">
                    <div class="am-bar" data-h="${h}" style="width:100%;height:0%;border-radius:8px 8px 3px 3px;background:${i === 3 ? '#323dd1' : '#c9d0f8'}"></div>
                    <span style="font-size:11px;color:var(--subtle);font-weight:600">${11 + i}h</span>
                  </div>
                `).join('')}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
              <div class="mv-card" style="background:#fef3c7;border-color:#f5cf83;padding:12px 14px"><strong style="color:var(--warn);font-size:13px">! Thiếu vé buffet</strong><span style="display:block;font-size:12px;color:var(--muted)">Bàn 1 · 299.000 ₫</span></div>
              <div class="mv-card" style="background:#ffe4ea;border-color:#f8bcc7;padding:12px 14px"><strong style="color:var(--rose);font-size:13px">● Hủy sau in bill</strong><span style="display:block;font-size:12px;color:var(--muted)">Bàn 5 · 120.000 ₫</span></div>
            </div>
          </div>
          <div class="mv-card" style="padding:18px;display:flex;flex-direction:column;gap:10px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:16px;color:var(--ink)">Nhật ký hệ thống</strong>
              <span class="mv-pill indigo">🔒 Bất biến</span>
            </div>
            ${[
              ['21:12', 'Thêm giờ Bàn 4 (+30′)', 'Quản lý'],
              ['20:45', 'Duyệt hủy 1× Sườn nướng', 'Quản lý'],
              ['19:20', 'Đổi giá Phở bò 60k → 65k', 'Chủ quán'],
              ['18:02', 'Đổi mã QR Bàn 2', 'Quản lý'],
              ['17:15', 'Ngừng quyền Minh phục vụ', 'Chủ quán'],
            ].map((row, i) => `
              <div class="am-log" data-i="${i}" style="padding:11px 12px;border-radius:10px;background:#f7f8fd;border:1px solid var(--line);font-size:13px">
                <div style="display:flex;justify-content:space-between"><strong style="color:var(--ink)">${row[1]}</strong><span class="tabular" style="color:var(--subtle)">${row[0]}</span></div>
                <span style="font-size:11px;color:var(--primary-logo);font-weight:700">${row[2]}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `));
      return {
        update(p) {
          animBeats(el, p);
          el.querySelector('#amRev').textContent = fmtVnd(lerp(0, 14850000, easeOut(seg(p, 0.08, 0.48))));
          el.querySelectorAll('.am-bar').forEach((b, i) => {
            b.style.height = `${Number(b.dataset.h) * easeOutBack(seg(p, 0.1 + i * 0.04, 0.36 + i * 0.04))}%`;
          });
          el.querySelectorAll('.am-log').forEach((r, i) => {
            const e = easeOut(seg(p, 0.4 + i * 0.08, 0.52 + i * 0.08));
            r.style.opacity = e;
            r.style.transform = `translateY(${lerp(12, 0, e)}px)`;
          });
        },
      };
    },
  };

  // =========================================================================
  // 19. OUTRO — Harmonious ecosystem + honest roadmap + replay hint
  // =========================================================================
  S.outro = {
    title: 'Hoàn tất & Lộ trình',
    mount(el) {
      el.innerHTML = `
        <div class="sc-root center">
          <img src="../public-training/logo.svg" id="otLogo" style="width:74px;height:74px;border-radius:22px;box-shadow:var(--shadow-win);margin-bottom:22px" />
          <h1 style="margin:0;font-size:52px;font-weight:800;color:var(--ink);letter-spacing:-0.028em">Vận hành trơn tru &amp; minh bạch</h1>
          <p style="margin:14px 0 34px;font-size:21px;color:var(--muted)">Quản trị, nhân viên và khách hàng kết nối đồng bộ trên Omnistock.</p>
          <div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center;max-width:960px;margin-bottom:32px">
            <span class="mv-pill indigo" style="padding:10px 18px;font-size:15px">✓ Quản trị &amp; 2FA</span>
            <span class="mv-pill teal" style="padding:10px 18px;font-size:15px">✓ Buffet &amp; Vé giờ</span>
            <span class="mv-pill warn" style="padding:10px 18px;font-size:15px">✓ Bếp 3 cột</span>
            <span class="mv-pill indigo" style="padding:10px 18px;font-size:15px">✓ Khách quét QR</span>
            <span class="mv-pill teal" style="padding:10px 18px;font-size:15px">✓ Nhật ký bất biến</span>
          </div>
          <div class="mv-card" style="display:inline-flex;align-items:center;gap:16px;padding:14px 24px;border-radius:16px">
            <span class="mv-pill warn">Đang phát triển</span>
            <span style="font-size:15px;color:var(--muted);font-weight:500">Chuyển khoản / QR ngân hàng  ·  Tự xuất hóa đơn điện tử  ·  Tự in phiếu bếp</span>
          </div>
        </div>
      `;
      return {
        update(p) {
          const s = easeOutBack(seg(p, 0, 0.25));
          el.querySelector('#otLogo').style.transform = `scale(${lerp(0.8, 1, s)}) rotate(${Math.sin(p * Math.PI * 2) * 3}deg)`;
        },
      };
    },
  };

  window.OMNISTOCK_SCENES = S;
})();
