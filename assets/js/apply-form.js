/* 応募フォーム — 部門出し分け・条件表示・検証・送信
   同意文言のSoT: 応募規約(D)節 v1.2。文言はHTML側に直書き(ここでは触らない)。 */
(function(){
  "use strict";

  var TERMS_VERSION = "2026-07 v1.2";      // 公開時に規約の版と必ず合わせる
  var ENDPOINT = "/api/entry";             // Cloudflare Workers(相対パス=ドメイン非依存)
  var MAX_FILES = 5;
  var MAX_SIZE = 10 * 1024 * 1024;         // 10MB

  var form = document.getElementById("entry-form");
  if(!form) return;

  /* ---------- 部門ごとの設問出し分け ---------- */
  var QUESTIONS = {
    "写真部門": [
      "あなたの紹介する暮らしの工夫は何ですか?",
      "この工夫はどんな場面で生まれましたか?",
      "この工夫によって何が変わりましたか?"
    ],
    "アイデア部門": [
      "あなたの生活であったらいいなと思うものは何ですか?",
      "この思いはどんな場面で生まれましたか?",
      "この思いによって何が変わると思いますか?"
    ],
    "道具部門": [
      "あなたの紹介する暮らしの工夫は何ですか?",
      "この工夫はどんな場面で生まれましたか?",
      "この工夫によって何が変わりましたか?"
    ]
  };
  /* 写真: 写真/道具部門=実質必須(添付 or 後日メール)、アイデア部門=任意 */
  var PHOTO_REQUIRED = { "写真部門": true, "アイデア部門": false, "道具部門": true };

  function currentBumon(){
    var el = form.querySelector('input[name="bumon"]:checked');
    return el ? el.value : null;
  }

  function renderBumon(){
    var b = currentBumon();
    var qs = QUESTIONS[b] || ["質問1", "質問2", "質問3"];
    for(var i = 1; i <= 3; i++){
      var label = document.getElementById("q" + i + "-label");
      var req = ' <span class="req">必須</span>';
      label.innerHTML = (QUESTIONS[b] ? qs[i-1] : "質問" + i + "(部門を選ぶと表示されます)") + req;
    }
    var badge = document.getElementById("photo-req-badge");
    var hint = document.getElementById("photo-hint");
    if(!b){
      badge.textContent = "必須";
      hint.textContent = "";
    }else if(PHOTO_REQUIRED[b]){
      badge.textContent = "必須";
      badge.className = "req";
      hint.textContent = "この部門は写真が必要です。いま手元になければ「後日メールで送る」を選べば応募できます。";
    }else{
      badge.textContent = "任意";
      badge.className = "opt";
      hint.textContent = "アイデア部門は写真がなくても応募できます。スケッチやメモの写真も歓迎です。";
    }
  }

  /* ---------- 写真アップロード(プレビュー・HEIC対応) ---------- */
  var files = [];   // {file, url|null}
  var input = document.getElementById("photo-input");
  var box = document.getElementById("upload-box");
  var previews = document.getElementById("previews");

  function isHeic(f){
    return /\.hei[cf]$/i.test(f.name) || /hei[cf]/i.test(f.type);
  }
  function addFiles(list){
    var msgs = [];
    for(var i = 0; i < list.length; i++){
      var f = list[i];
      if(files.length >= MAX_FILES){ msgs.push("写真は5枚までです。"); break; }
      if(f.size > MAX_SIZE){ msgs.push("「" + f.name + "」は10MBを超えています。スマホの設定で小さめに書き出すか、別の写真をお試しください。"); continue; }
      var ok = /image\/(jpeg|png|heic|heif)/i.test(f.type) || /\.(jpe?g|png|hei[cf])$/i.test(f.name);
      if(!ok){ msgs.push("「" + f.name + "」は対応していない形式です(JPG・PNG・HEICが使えます)。"); continue; }
      files.push({ file: f, url: isHeic(f) ? null : URL.createObjectURL(f) });
    }
    renderPreviews();
    showAlert(msgs.join("\n"));
    validateField(document.getElementById("fld-photos"));
  }
  function renderPreviews(){
    previews.innerHTML = "";
    files.forEach(function(item, idx){
      var fig = document.createElement("figure");
      if(item.url){
        var img = document.createElement("img");
        img.src = item.url;
        img.alt = "選択した写真 " + (idx + 1);
        fig.appendChild(img);
      }else{
        var tile = document.createElement("div");
        tile.className = "ph-file";
        tile.textContent = item.file.name + "(iPhoneの写真・受付できます)";
        fig.appendChild(tile);
      }
      var del = document.createElement("button");
      del.type = "button";
      del.textContent = "×";
      del.setAttribute("aria-label", (idx + 1) + "枚目の写真を取り消す");
      del.addEventListener("click", function(){
        if(item.url) URL.revokeObjectURL(item.url);
        files.splice(files.indexOf(item), 1);
        renderPreviews();
      });
      fig.appendChild(del);
      var cap = document.createElement("figcaption");
      cap.textContent = item.file.name;
      fig.appendChild(cap);
      previews.appendChild(fig);
    });
  }
  input.addEventListener("change", function(){ addFiles(input.files); input.value = ""; });
  ["dragover", "dragenter"].forEach(function(ev){
    box.addEventListener(ev, function(e){ e.preventDefault(); box.classList.add("drag"); });
  });
  ["dragleave", "drop"].forEach(function(ev){
    box.addEventListener(ev, function(e){ e.preventDefault(); box.classList.remove("drag"); });
  });
  box.addEventListener("drop", function(e){
    if(e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
  });

  /* ---------- 条件表示 ---------- */
  function syncConditional(){
    var minor = form.querySelector('input[name="minor"]:checked');
    var g = document.getElementById("fld-consent-guardian");
    g.hidden = !(minor && minor.value === "18歳未満");

    var tp = form.querySelector('input[name="thirdparty"]:checked');
    var t = document.getElementById("fld-consent-thirdparty");
    t.hidden = !(tp && tp.value === "はい");

    var dn = form.querySelector('input[name="display_name"]:checked');
    var nick = document.getElementById("fld-display-nickname");
    nick.hidden = !(dn && dn.value === "ニックネーム・イニシャル");
  }
  form.addEventListener("change", function(e){
    if(e.target.name === "bumon") renderBumon();
    syncConditional();
    var fld = e.target.closest(".field");
    if(fld && fld.classList.contains("invalid")) validateField(fld);
  });

  /* ---------- 検証(エラーは責めない文で・色+テキスト併記) ---------- */
  function setInvalid(fld, bad){
    fld.classList.toggle("invalid", !!bad);
    return !bad;
  }
  function validateField(fld){
    var id = fld.id;
    switch(id){
      case "fld-bumon": return setInvalid(fld, !currentBumon());
      case "fld-title": return setInvalid(fld, !document.getElementById("title").value.trim());
      case "fld-photos": {
        var b = currentBumon();
        var need = b ? PHOTO_REQUIRED[b] : true;
        var later = document.getElementById("photo-later").checked;
        return setInvalid(fld, need && files.length === 0 && !later);
      }
      case "fld-q1": return setInvalid(fld, !document.getElementById("q1").value.trim());
      case "fld-q2": return setInvalid(fld, !document.getElementById("q2").value.trim());
      case "fld-q3": return setInvalid(fld, !document.getElementById("q3").value.trim());
      case "fld-name": return setInvalid(fld, !document.getElementById("name").value.trim());
      case "fld-email": {
        var v = document.getElementById("email").value.trim();
        return setInvalid(fld, !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
      }
      case "fld-applicant-type": return setInvalid(fld, !form.querySelector('input[name="applicant_type"]:checked'));
      case "fld-minor": return setInvalid(fld, !form.querySelector('input[name="minor"]:checked'));
      case "fld-thirdparty-q": return setInvalid(fld, !form.querySelector('input[name="thirdparty"]:checked'));
      case "fld-consent-entry": return setInvalid(fld, !form.querySelector('input[name="consent_entry"]').checked);
      case "fld-consent-original": return setInvalid(fld, !form.querySelector('input[name="consent_original"]').checked);
      case "fld-consent-sensitive": return setInvalid(fld, !form.querySelector('input[name="consent_sensitive"]').checked);
      case "fld-consent-guardian":
        return setInvalid(fld, !fld.hidden && !form.querySelector('input[name="consent_guardian"]').checked);
      case "fld-consent-thirdparty":
        return setInvalid(fld, !fld.hidden && !form.querySelector('input[name="consent_thirdparty"]').checked);
      case "fld-display-name": return setInvalid(fld, !form.querySelector('input[name="display_name"]:checked'));
      case "fld-publish-outside": return setInvalid(fld, !form.querySelector('input[name="publish_outside"]:checked'));
      case "fld-face-photo": return setInvalid(fld, !form.querySelector('input[name="face_photo"]:checked'));
      default: return true;
    }
  }
  function validateAll(){
    var ok = true, first = null;
    form.querySelectorAll(".field[id]").forEach(function(fld){
      if(fld.id === "fld-phone" || fld.id === "fld-display-nickname") return;
      if(!validateField(fld)){ ok = false; if(!first) first = fld; }
    });
    return { ok: ok, first: first };
  }

  var alertBox = document.getElementById("form-alert");
  function showAlert(msg){
    alertBox.textContent = msg || "";
    alertBox.classList.toggle("show", !!msg);
  }

  /* ---------- 送信 ---------- */
  var btn = document.getElementById("submit-btn");
  form.addEventListener("submit", function(e){
    e.preventDefault();
    showAlert("");
    var r = validateAll();
    if(!r.ok){
      showAlert("入力の確認をお願いします。未入力・未選択の項目に印を付けました。");
      r.first.scrollIntoView({ block: "center" });
      var focusable = r.first.querySelector("input,textarea,select");
      if(focusable) focusable.focus({ preventScroll: true });
      return;
    }

    var b = currentBumon();
    var qs = QUESTIONS[b];
    var fd = new FormData();
    fd.append("bumon", b);
    fd.append("title", document.getElementById("title").value.trim());
    fd.append("photo_method",
      files.length ? "このフォームで添付した"
      : (document.getElementById("photo-later").checked ? "後日メールで送る" : "写真なし(アイデアのみ)"));
    for(var i = 1; i <= 3; i++){
      fd.append("q" + i + "_label", qs[i-1]);
      fd.append("q" + i, document.getElementById("q" + i).value.trim());
    }
    fd.append("name", document.getElementById("name").value.trim());
    fd.append("email", document.getElementById("email").value.trim());
    fd.append("phone", document.getElementById("phone").value.trim());
    ["applicant_type","minor","thirdparty","display_name","publish_outside","face_photo"].forEach(function(n){
      var el = form.querySelector('input[name="' + n + '"]:checked');
      fd.append(n, el ? el.value : "");
    });
    fd.append("display_nickname", document.getElementById("display_nickname").value.trim());
    ["consent_entry","consent_original","consent_sensitive","consent_guardian","consent_thirdparty"].forEach(function(n){
      var el = form.querySelector('input[name="' + n + '"]');
      fd.append(n, el.checked ? el.value : "");
    });
    fd.append("terms_version", TERMS_VERSION);
    files.forEach(function(item){ fd.append("photos", item.file, item.file.name); });

    /* Turnstile(設置済みの場合のみトークンが入る) */
    var ts = form.querySelector('[name="cf-turnstile-response"]');
    if(ts) fd.append("cf-turnstile-response", ts.value);

    btn.disabled = true;
    btn.innerHTML = "送信しています…";
    fetch(ENDPOINT, { method: "POST", body: fd })
      .then(function(res){
        if(!res.ok) return res.json().catch(function(){ return {}; }).then(function(j){
          throw new Error(j.message || "send-failed");
        });
        return res.json();
      })
      .then(function(j){ showDone(j); })
      .catch(function(){
        btn.disabled = false;
        btn.innerHTML = 'この内容で応募する <span class="arrow">→</span>';
        showAlert("送信できませんでした。通信の状態をご確認のうえ、もう一度お試しください。何度も続く場合は、お手数ですが事務局(0567-55-8253)までご連絡ください。入力いただいた内容はこの画面に残っています。");
      });
  });

  /* ---------- 完了画面(選んだ範囲を控えに再掲=言った言わないを防ぐ) ---------- */
  function showDone(resp){
    form.querySelectorAll(".form-sec, .submit-row").forEach(function(el){ el.style.display = "none"; });
    var panel = document.getElementById("done-panel");
    var receipt = document.getElementById("receipt");
    function row(dt, dd, bold){
      var div = document.createElement("div");
      var t = document.createElement("dt"); t.textContent = dt;
      var d = document.createElement("dd");
      if(bold){ var bEl = document.createElement("b"); bEl.textContent = dd; d.appendChild(bEl); }
      else d.textContent = dd;
      div.appendChild(t); div.appendChild(d);
      receipt.appendChild(div);
    }
    row("受付番号", resp && resp.receipt_no ? resp.receipt_no : "メールでお知らせします", true);
    row("部門", currentBumon());
    row("タイトル", document.getElementById("title").value.trim());
    var dn = form.querySelector('input[name="display_name"]:checked');
    row("お名前の表記", dn ? dn.value : "");
    var po = form.querySelector('input[name="publish_outside"]:checked');
    row("会場の外での公開", po ? po.value : "");
    var fp = form.querySelector('input[name="face_photo"]:checked');
    row("顔が写る写真", fp ? fp.value : "");
    if(document.getElementById("photo-later").checked) row("写真", "後日メールで送る(宛先は控えのメールに記載)");
    panel.classList.add("show");
    panel.scrollIntoView({ block: "start" });
    panel.focus();
  }

  renderBumon();
  syncConditional();
})();
