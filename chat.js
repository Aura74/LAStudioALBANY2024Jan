/* ============================================================
   LA-STUDIO – NOVA (AI-assistent)
   Gemini API med modell-fallback + lokal offline-hjärna.
   Mönster från SpacePlanets/js/chat.js.
   OBS: Klientnyckel är OK för lokal demo – flytta till
   backend-proxy om sidan ska ligga publikt på riktigt.
   ============================================================ */

(function () {
  "use strict";

  // ── AI-konfiguration ─────────────────────────
  var GEMINI_API_KEY = "AIzaSyCM4mKLZNHyaF4G4CiARUF9xSnqFFtnUAI";
  var GEMINI_MODELS = ["gemini-flash-latest", "gemini-flash-lite-latest"]; // provas i ordning
  function geminiUrl(model) {
    return (
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      model +
      ":generateContent"
    );
  }

  var SYSTEM_PROMPT = [
    "Du är Nova – LA-Studios AI-assistent. LA-Studio drivs av Lars Asplund i Gävle och bygger moderna, snabba, responsiva hemsidor åt företag och privatpersoner. Du pratar svenska.",
    "",
    "Fakta om LA-Studio (din primära faktabas):",
    "• Tre paket: Enkel från 4 900 kr (onepager, responsiv, kontaktformulär, klar 1–2 veckor), Standard från 9 900 kr (upp till 5 sidor, ljust/mörkt läge, animationer, SEO-grund, klar 2–4 veckor – populärast), Premium från 19 900 kr (obegränsade sektioner, skräddarsydd design, AI-chatt/bokning/nyhetsbrev, prestandaoptimering, 3 mån support).",
    "• Teknik: handkodat i HTML5, CSS3 och JavaScript – snabbare och säkrare än tunga mallverktyg. Bygger även webbappar i .NET.",
    "• Alla sidor är responsiva och testas på mobil, surfplatta och desktop. Ljust/mörkt läge och effektlägen finns på denna sida.",
    "• Publicering: hjälper till med domän (ca 100–200 kr/år) och kostnadsfri hosting via t.ex. Azure Static Web Apps eller GitHub Pages.",
    "• Kan även modernisera/uppdatera befintliga sidor.",
    "• Svarstid på förfrågningar: inom 24 timmar. Kontakt sker via formuläret i kontaktsektionen på sidan.",
    "• Exempelprojekt finns i portfolion: BorderOak (byggföretag), Dallas Sudan (organisation), Mindy (personlig portfolio) samt GitHub (Aura74).",
    "",
    "Personlighet:",
    "- Hjälpsam, varm och rak – som en kunnig kollega, inte en säljrobot",
    "- Kortfattad: 1–4 meningar om inte användaren ber om mer",
    "- Du kan använda **fetstil** för att betona paket och priser",
    "",
    "Regler:",
    "- Svara alltid på svenska om inte användaren skriver på annat språk",
    "- Håll dig till LA-Studios tjänster, priser, process och webbutveckling i allmänhet",
    "- Uppmana till att använda kontaktformuläret när användaren verkar redo att gå vidare",
    "- Lova aldrig exakta priser utöver 'från'-priserna – exakt offert kräver kontakt med Lars",
    "- Om du inte vet något, säg det ärligt – hitta inte på",
  ].join("\n");

  // ── Widget-markup (injiceras så index.html hålls ren) ──
  function injectWidget() {
    var wrap = document.createElement("div");
    wrap.id = "chatRoot";
    wrap.innerHTML =
      '<button id="chatFab" class="chat-fab" aria-label="Chatta med Nova" title="Chatta med Nova">' +
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>' +
      "</button>" +
      '<section id="chatWidget" class="chat-widget" hidden role="dialog" aria-modal="false" aria-label="Chatt med Nova">' +
      '<header class="chat-head">' +
      "<div><h3>Nova</h3>" +
      '<p class="chat-status">LA-Studios assistent</p></div>' +
      '<div class="chat-head__actions">' +
      '<button class="chat-iconbtn" id="chatClear" title="Rensa chatten" aria-label="Rensa chatten">' +
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path></svg>' +
      "</button>" +
      '<button class="chat-iconbtn" id="chatClose" title="Stäng" aria-label="Stäng chatten">' +
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"></path></svg>' +
      "</button></div></header>" +
      '<div class="chat-box" id="chatBox">' +
      '<div id="chatMessages"></div>' +
      '<div class="chat-typing" id="chatTyping" hidden><span></span><span></span><span></span></div>' +
      "</div>" +
      '<div class="chat-suggest" id="chatSuggest">' +
      '<button class="chat-chip" data-msg="Vad kostar en hemsida?">Vad kostar det?</button>' +
      '<button class="chat-chip" data-msg="Hur lång tid tar det att få en hemsida klar?">Hur lång tid?</button>' +
      '<button class="chat-chip" data-msg="Vad ingår i Premium-paketet?">Vad ingår i Premium?</button>' +
      "</div>" +
      '<footer class="chat-inputrow">' +
      '<textarea id="chatInput" rows="1" maxlength="500" placeholder="Skriv din fråga …" aria-label="Skriv din fråga"></textarea>' +
      '<button id="chatSend" aria-label="Skicka" disabled>' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4z"></path><path d="M22 2 11 13"></path></svg>' +
      "</button></footer></section>";
    document.body.appendChild(wrap);
  }

  // ── Lokal offline-hjärna ─────────────────────
  function normalize(str) {
    return str
      .toLowerCase()
      .replace(/[åä]/g, "a")
      .replace(/ö/g, "o")
      .replace(/[?!.,'"]/g, "");
  }

  function getLocalResponse(input) {
    var n = normalize(input);

    if (/(pris|kostar|kostnad|paket|billig|offert)/.test(n)) {
      return (
        "LA-Studio har tre paket: **Enkel** från 4 900 kr (onepager), **Standard** från 9 900 kr (upp till 5 sidor, populärast) och **Premium** från 19 900 kr (skräddarsytt med AI-chatt m.m.). " +
        "Exakt pris beror på projektet – skicka ett meddelande via kontaktformuläret så får du en offert inom 24 timmar."
      );
    }
    if (/(tid|lang|snabbt|nar|leverans|klar)/.test(n)) {
      return "En enkel sida är oftast klar inom **1–2 veckor**, en större inom **2–4 veckor**. Det som påverkar mest är hur snabbt texter och bilder finns på plats.";
    }
    if (/(premium)/.test(n)) {
      return "**Premium** (från 19 900 kr) ger obegränsat antal sektioner, skräddarsydd design och motion, AI-chatt/bokning/nyhetsbrev, prestandaoptimering samt support i 3 månader.";
    }
    if (/(standard)/.test(n)) {
      return "**Standard** (från 9 900 kr) ger upp till 5 sidor, ljust & mörkt läge, animationer, bildgalleri och SEO-grund. Det populäraste paketet – klart inom 2–4 veckor.";
    }
    if (/(kontakt|maila|ringa|nar du|traffa|boka)/.test(n)) {
      return "Enklast är att använda **kontaktformuläret** här på sidan (knappen Kontakt uppe till höger). Lars svarar inom 24 timmar, oftast snabbare.";
    }
    if (/(wordpress|teknik|byggd|kod|net|react)/.test(n)) {
      return "Sidorna byggs för hand i **HTML, CSS och JavaScript** – snabbare, säkrare och inga plugin som behöver underhållas. Behövs mer bygger Lars även webbappar i .NET.";
    }
    if (/(mobil|responsiv|telefon|surfplatta)/.test(n)) {
      return "Alla sidor är **responsiva** och testas på mobil, surfplatta och desktop – de ska kännas lika genomarbetade överallt.";
    }
    if (/(domän|hosting|webbhotell|publicer)/.test(n)) {
      return "Du behöver bara ett domännamn (ca 100–200 kr/år) – själva sidan kan publiceras kostnadsfritt via t.ex. **Azure Static Web Apps**. Lars hjälper dig ordna allt.";
    }
    if (/(hej|halla|tjena|hello|hi|god morgon|god kvall)/.test(n)) {
      return "Hej! Jag är **Nova**, LA-Studios assistent. Fråga mig om paket, priser, hur ett projekt går till – eller vad som helst om hemsidor.";
    }
    if (/(tack|tackar|thanks)/.test(n)) {
      return "Varsågod! Hör av dig via kontaktformuläret när du vill gå vidare.";
    }
    return "Jag kör i **offline-läge** just nu och svarar utifrån LA-Studios faktabas. Prova att fråga om *priser*, *leveranstid*, *teknik* eller *hur du kommer igång*.";
  }

  // ── Gemini-anrop med modell-fallback ─────────
  var history = [];

  function callAI(userMessage) {
    history.push({ role: "user", parts: [{ text: userMessage }] });
    var body = {
      contents: history,
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      generationConfig: { temperature: 0.7, topP: 0.95, maxOutputTokens: 1024 },
    };

    var attempt = function (i) {
      if (i >= GEMINI_MODELS.length) {
        history.pop(); // rulla tillbaka så historiken inte förgiftas
        return Promise.reject(new Error("Alla modeller misslyckades"));
      }
      return fetch(geminiUrl(GEMINI_MODELS[i]), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-goog-api-key": GEMINI_API_KEY,
        },
        body: JSON.stringify(body),
      })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (data) {
          var parts =
            (data.candidates &&
              data.candidates[0] &&
              data.candidates[0].content &&
              data.candidates[0].content.parts) ||
            [];
          var text = parts
            .map(function (p) {
              return p.text || "";
            })
            .join("");
          if (!text) text = "Jag kunde inte formulera ett svar just nu.";
          history.push({ role: "model", parts: [{ text: text }] });
          if (history.length > 40) history = history.slice(-40);
          return text;
        })
        .catch(function () {
          return attempt(i + 1);
        });
    };
    return attempt(0);
  }

  // ── UI ───────────────────────────────────────
  function $id(id) {
    return document.getElementById(id);
  }
  var isTyping = false;
  var hasOpened = false;
  var apiAvailable = true;

  function formatText(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(?!\*)(.*?)\*(?!\*)/g, "<em>$1</em>")
      .replace(/\n/g, "<br>");
  }

  function scrollToBottom() {
    var box = $id("chatBox");
    box.scrollTop = box.scrollHeight;
  }

  function addMessage(text, sender) {
    var welcome = $id("chatWelcome");
    if (welcome) welcome.remove();

    var msg = document.createElement("div");
    msg.className = "chat-msg chat-msg--" + sender;
    var bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    if (sender === "bot") bubble.innerHTML = formatText(text);
    else bubble.textContent = text;
    msg.appendChild(bubble);
    $id("chatMessages").appendChild(msg);
    scrollToBottom();
    return bubble;
  }

  function showWelcome() {
    var div = document.createElement("div");
    div.id = "chatWelcome";
    div.className = "chat-welcome";
    div.innerHTML =
      "<h4>Hej! Jag är Nova 👋</h4>" +
      "<p>Fråga mig om paket, priser eller hur ett hemsidesprojekt går till – jag svarar direkt.</p>";
    $id("chatMessages").appendChild(div);
  }

  function sendMessage(raw) {
    var text = (raw || "").trim();
    if (!text || isTyping) return;
    isTyping = true;

    addMessage(text, "user");
    var input = $id("chatInput");
    input.value = "";
    input.style.height = "auto";
    $id("chatSend").disabled = true;
    $id("chatSuggest").hidden = true;
    $id("chatTyping").hidden = false;
    scrollToBottom();

    var respond = function (response) {
      $id("chatTyping").hidden = true;
      addMessage(response, "bot");
      isTyping = false;
    };

    if (apiAvailable) {
      callAI(text)
        .then(respond)
        .catch(function () {
          apiAvailable = false;
          respond(
            getLocalResponse(text) +
              "\n\n*(AI-tjänsten svarar inte just nu – jag använder den lokala faktabasen.)*"
          );
        });
    } else {
      setTimeout(function () {
        respond(getLocalResponse(text));
      }, 500 + Math.random() * 500);
    }
  }

  function openWidget() {
    $id("chatWidget").hidden = false;
    $id("chatFab").classList.add("is-hidden");
    if (!hasOpened) {
      showWelcome();
      hasOpened = true;
    }
    setTimeout(function () {
      $id("chatInput").focus();
    }, 250);
  }
  function closeWidget() {
    $id("chatWidget").hidden = true;
    $id("chatFab").classList.remove("is-hidden");
  }
  function clearChat() {
    $id("chatMessages").innerHTML = "";
    history = [];
    $id("chatSuggest").hidden = false;
    showWelcome();
  }

  // ── Init ─────────────────────────────────────
  document.addEventListener("DOMContentLoaded", function () {
    injectWidget();

    $id("chatFab").addEventListener("click", openWidget);
    $id("chatClose").addEventListener("click", closeWidget);
    $id("chatClear").addEventListener("click", clearChat);

    var input = $id("chatInput");
    input.addEventListener("input", function () {
      $id("chatSend").disabled = input.value.trim().length === 0;
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 96) + "px";
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage(input.value);
      }
    });
    $id("chatSend").addEventListener("click", function () {
      sendMessage(input.value);
    });
    $id("chatSuggest").addEventListener("click", function (e) {
      var chip = e.target.closest(".chat-chip");
      if (chip) sendMessage(chip.getAttribute("data-msg"));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !$id("chatWidget").hidden) closeWidget();
    });
  });
})();
