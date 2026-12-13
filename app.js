// --- FUNKCIJE ---
function ocistiRacun(racunStr) {
  const samoCifre = String(racunStr).replace(/\D/g, '');
  if (samoCifre.length > 5 && samoCifre.length < 18) {
    const kodBanke = samoCifre.slice(0, 3);
    const kontrolniBroj = samoCifre.slice(-2);
    const partijaRacuna = samoCifre.slice(3, -2);
    const partijaSaNulam = partijaRacuna.padStart(13, '0');
    return `${kodBanke}${partijaSaNulam}${kontrolniBroj}`;
  }
  return samoCifre.padStart(18, '0');
}

function formatirajZaPrikaz(racun18Cifara) {
  if (racun18Cifara.length === 18) {
    return `${racun18Cifara.slice(0, 3)}-${racun18Cifara.slice(3, -2)}-${racun18Cifara.slice(-2)}`;
  }
  return racun18Cifara;
}

function formatirajBrojSaTackom(broj) {
  return Math.round(broj).toLocaleString('de-DE');
}

function ukloniKvacice(str) {
  return String(str)
    .replace(/č/g, 'c').replace(/Č/g, 'C')
    .replace(/ć/g, 'c').replace(/Ć/g, 'C')
    .replace(/š/g, 's').replace(/Š/g, 'S')
    .replace(/đ/g, 'dj').replace(/Đ/g, 'Dj')
    .replace(/ž/g, 'z').replace(/Ž/g, 'Z');
}

// Pomoćna funkcija za preuzimanje slike preko bloba (da radi pouzdano na mobilnim uređajima)
async function preuzmiQR(url, nazivFajla) {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = nazivFajla;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(blobUrl);
  } catch (err) {
    window.open(url, '_blank');
  }
}

// Pomoćna funkcija za deljenje slike QR koda (Web Share API) sa fallback-om za desktop
async function podeliQR(url, nazivFajla, tekstPoruke) {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const fajl = new File([blob], nazivFajla, { type: "image/png" });

    if (navigator.canShare && navigator.canShare({ files: [fajl] })) {
      await navigator.share({
        files: [fajl],
        title: "IPS QR za uplatu",
        text: tekstPoruke
      });
    } else {
      const opcija = confirm(
        "Direktno slanje slike QR koda podržano je samo na mobilnim uređajima.\n\n" +
        "Klikni OK da pošalješ tekstualni podsetnik na WhatsApp (ili Cancel za preuzimanje slike)."
      );
      if (opcija) {
        window.open(`https://wa.me/?text=${encodeURIComponent(tekstPoruke)}`, "_blank");
      } else {
        preuzmiQR(url, nazivFajla);
      }
    }
  } catch (err) {
    if (err.name !== "AbortError") {
      console.error("Greška pri deljenju:", err);
      alert("Došlo je do greške pri deljenju. Pokušaj sa opcijom 'Sačuvaj QR'.");
    }
  }
}

// --- STANJE APLIKACIJE ---
let stanje = {
  userName: "",
  userBank: "",
  vRacun: 0,
  vDostava: 0,
  metoda: "Ravnopravno",
  brojLjudi: 2,
  clanoviUcesnici: [],
  rucniIznosi: {}
};

const KLJUC_PRIMAOC = "betterSplit_primalac_v1";

function sacuvajPrimaoca() {
  try {
    const podaci = {
      userName: stanje.userName || "",
      userBank: stanje.userBank || ""
    };
    localStorage.setItem(KLJUC_PRIMAOC, JSON.stringify(podaci));
  } catch (err) {
    console.warn("Nije moguće sačuvati podatke u localStorage:", err);
  }
}

function ucitajPrimaoca() {
  try {
    const sacuvano = localStorage.getItem(KLJUC_PRIMAOC);
    if (!sacuvano) return;

    const podaci = JSON.parse(sacuvano);

    if (typeof podaci.userName === "string") {
      stanje.userName = podaci.userName;
      if (inputUserName) inputUserName.value = podaci.userName;
    }

    if (typeof podaci.userBank === "string") {
      stanje.userBank = podaci.userBank;
      if (inputUserBank) {
        inputUserBank.value = podaci.userBank;
        azurirajValidacijuRacuna();
      }
    }

    sinhronizujBrzaPoljaIzStanja();
    proveriGlavniQRUslov();
  } catch (err) {
    console.warn("Nije moguće učitati podatke iz localStorage-a:", err);
  }
}

// --- DOM ELEMENTI ---
const glavniPodelaKontejner = document.getElementById("glavniPodelaKontejner");
const btnBrzoKreiranje = document.getElementById("btnBrzoKreiranje");
const brzoKreiranjePanel = document.getElementById("brzoKreiranjePanel");
const btnNazadNaPodelu = document.getElementById("btnNazadNaPodelu");
const brzoPrimalac = document.getElementById("brzoPrimalac");
const brzoRacun = document.getElementById("brzoRacun");
const brzoIznos = document.getElementById("brzoIznos");
const btnGenerisiBrziQR = document.getElementById("btnGenerisiBrziQR");

const inputUserName = document.getElementById("userName");
const inputUserBank = document.getElementById("userBank");
const validAccountBanner = document.getElementById("validAccountBanner");
const validAccountDisplay = document.getElementById("validAccountDisplay");
const inputVRacun = document.getElementById("vRacun");
const inputVDostava = document.getElementById("vDostava");
const btnNoviIznos = document.getElementById("btnNoviIznos");
const sumaUkupnoDisplay = document.getElementById("sumaUkupnoDisplay");
const pillBtns = document.querySelectorAll(".pill-btn");
const panelRavnopravno = document.getElementById("panelRavnopravno");
const panelRucni = document.getElementById("panelRucni");
const brojLjudiInput = document.getElementById("brojLjudi");
const infoRavnopravno = document.getElementById("infoRavnopravno");
const poOsobiDisplay = document.getElementById("poOsobiDisplay");
const novoImeInput = document.getElementById("novoImeInput");
const dostavaInfoBox = document.getElementById("dostavaInfoBox");
const dostavaPoOsobiDisplay = document.getElementById("dostavaPoOsobiDisplay");
const listaUcesnikaContainer = document.getElementById("listaUcesnikaContainer");
const statusRazlikeContainer = document.getElementById("statusRazlikeContainer");
const btnObrisiListu = document.getElementById("btnObrisiListu");
const btnGenerisiQR = document.getElementById("btnGenerisiQR");
const qrRezultatiContainer = document.getElementById("qrRezultatiContainer");

// --- EVENT LISTENERS ---
if (inputUserName) {
  inputUserName.addEventListener("input", (e) => {
    stanje.userName = e.target.value;
    if (brzoPrimalac) brzoPrimalac.value = e.target.value;
    proveriGlavniQRUslov();
    proveriBrziQRUslov();
    sacuvajPrimaoca();
  });
}

if (inputUserBank) {
  inputUserBank.addEventListener("input", (e) => {
    stanje.userBank = e.target.value;
    if (brzoRacun) brzoRacun.value = e.target.value;
    azurirajValidacijuRacuna();
    proveriGlavniQRUslov();
    proveriBrziQRUslov();
    sacuvajPrimaoca();
  });
}

if (btnBrzoKreiranje) {
  btnBrzoKreiranje.addEventListener("click", otvoriBrzoKreiranje);
}

if (btnNazadNaPodelu) {
  btnNazadNaPodelu.addEventListener("click", zatvoriBrzoKreiranje);
}

if (brzoPrimalac) {
  brzoPrimalac.addEventListener("input", (e) => {
    stanje.userName = e.target.value;
    if (inputUserName) inputUserName.value = e.target.value;
    sacuvajPrimaoca();
    proveriBrziQRUslov();
  });
}

if (brzoRacun) {
  brzoRacun.addEventListener("input", (e) => {
    stanje.userBank = e.target.value;
    if (inputUserBank) {
      inputUserBank.value = e.target.value;
      azurirajValidacijuRacuna();
    }
    sacuvajPrimaoca();
    proveriBrziQRUslov();
  });
}

if (brzoIznos) {
  brzoIznos.addEventListener("input", () => {
    proveriBrziQRUslov();
  });
}

if (btnGenerisiBrziQR) {
  btnGenerisiBrziQR.addEventListener("click", generisiBrziQR);
}

if (inputVRacun) {
  inputVRacun.addEventListener("input", (e) => {
    stanje.vRacun = parseFloat(e.target.value) || 0;
    osveziProracune();
  });
}

if (inputVDostava) {
  inputVDostava.addEventListener("input", (e) => {
    stanje.vDostava = parseFloat(e.target.value) || 0;
    osveziProracune();
  });
}

if (btnNoviIznos) {
  btnNoviIznos.addEventListener("click", () => {
    stanje.vRacun = 0;
    stanje.vDostava = 0;
    stanje.brojLjudi = 2;
    stanje.clanoviUcesnici = [];
    stanje.rucniIznosi = {};
    if (inputVRacun) inputVRacun.value = "";
    if (inputVDostava) inputVDostava.value = "";
    if (brojLjudiInput) brojLjudiInput.value = "2";
    if (novoImeInput) novoImeInput.value = "";
    qrRezultatiContainer.innerHTML = "";
    osveziProracune();
  });
}

pillBtns.forEach(btn => {
  btn.addEventListener("click", (e) => {
    pillBtns.forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    stanje.metoda = e.target.getAttribute("data-method");
    if (stanje.metoda === "Ravnopravno") {
      if (panelRavnopravno) panelRavnopravno.style.display = "block";
      if (panelRucni) panelRucni.style.display = "none";
    } else {
      if (panelRavnopravno) panelRavnopravno.style.display = "none";
      if (panelRucni) panelRucni.style.display = "block";
    }
    osveziProracune();
  });
});

if (brojLjudiInput) {
  brojLjudiInput.addEventListener("input", (e) => {
    stanje.brojLjudi = parseInt(e.target.value) || 1;
    osveziProracune();
  });
}

if (novoImeInput) {
  novoImeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const ime = novoImeInput.value.trim();
      if (ime && !stanje.clanoviUcesnici.includes(ime)) {
        stanje.clanoviUcesnici.push(ime);
        stanje.rucniIznosi[ime] = 0;
        novoImeInput.value = "";
        renderujRucneUcesnike();
        osveziProracune();
      }
    }
  });
}

if (btnObrisiListu) {
  btnObrisiListu.addEventListener("click", () => {
    stanje.clanoviUcesnici = [];
    stanje.rucniIznosi = {};
    renderujRucneUcesnike();
    osveziProracune();
  });
}

if (btnGenerisiQR) {
  btnGenerisiQR.addEventListener("click", () => {
    generisiQRKodove();
  });
}

// --- LOGIKA I PRIKAZ ---
function kreirajQRKarticu({ naslov, iznos, ipsData, nazivFajla, tekstPoruke }) {
  const izFmt = Number(iznos).toFixed(2).replace('.', ',');
  const kompletanIps = ipsData.replace("__IZNOS__", izFmt);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(kompletanIps)}`;

  const card = document.createElement("div");
  card.className = "qr-card";

  const h4 = document.createElement("h4");
  h4.textContent = naslov;
  card.appendChild(h4);

  const qrWrapper = document.createElement("div");
  qrWrapper.className = "qr-image-wrapper";

  const qrBox = document.createElement("div");
  qrBox.className = "qr-image-box";

  const img = document.createElement("img");
  img.src = qrUrl;
  img.alt = "IPS QR Kod";

  qrBox.appendChild(img);
  qrWrapper.appendChild(qrBox);
  card.appendChild(qrWrapper);

  const downloadBtn = document.createElement("button");
  downloadBtn.className = "qr-download-btn";
  downloadBtn.innerHTML = "💾 Sačuvaj QR";
  downloadBtn.addEventListener("click", () => {
    preuzmiQR(qrUrl, nazivFajla);
  });
  card.appendChild(downloadBtn);

  const shareBtn = document.createElement("button");
  shareBtn.className = "qr-download-btn";
  shareBtn.style.marginLeft = "8px";
  shareBtn.innerHTML = "📤 Podeli QR";
  shareBtn.addEventListener("click", () => {
    podeliQR(qrUrl, nazivFajla, tekstPoruke);
  });
  card.appendChild(shareBtn);

  qrRezultatiContainer.appendChild(card);
}

function sinhronizujBrzaPoljaIzStanja() {
  if (brzoPrimalac) brzoPrimalac.value = stanje.userName || "";
  if (brzoRacun) brzoRacun.value = stanje.userBank || "";
  proveriBrziQRUslov();
}

function proveriBrziQRUslov() {
  if (!btnGenerisiBrziQR) return;
  const imaPrimaoca = (stanje.userName || "").trim().length > 0;
  const imaRacun = (stanje.userBank || "").trim().length > 0;
  const iznosVal = parseFloat(brzoIznos?.value) || 0;

  if (imaPrimaoca && imaRacun && iznosVal > 0) {
    btnGenerisiBrziQR.style.display = "block";
  } else {
    btnGenerisiBrziQR.style.display = "none";
    if (brzoKreiranjePanel && brzoKreiranjePanel.style.display !== "none") {
      qrRezultatiContainer.innerHTML = "";
    }
  }
}

function otvoriBrzoKreiranje() {
  if (glavniPodelaKontejner) glavniPodelaKontejner.style.display = "none";
  if (brzoKreiranjePanel) brzoKreiranjePanel.style.display = "block";
  if (brzoIznos) brzoIznos.value = "";
  qrRezultatiContainer.innerHTML = "";
  sinhronizujBrzaPoljaIzStanja();
}

function zatvoriBrzoKreiranje() {
  if (brzoKreiranjePanel) brzoKreiranjePanel.style.display = "none";
  if (glavniPodelaKontejner) glavniPodelaKontejner.style.display = "block";
  qrRezultatiContainer.innerHTML = "";
  osveziProracune();
}

function generisiBrziQR() {
  const iznosVal = Math.round(parseFloat(brzoIznos?.value) || 0);
  const cRacun = ocistiRacun(stanje.userBank);
  const racunZaPrikaz = formatirajZaPrikaz(cRacun);
  const imePrimaoca = ukloniKvacice(stanje.userName.trim());

  if (!imePrimaoca || !cRacun || iznosVal <= 0) return;

  qrRezultatiContainer.innerHTML = "";

  kreirajQRKarticu({
    naslov: `Iznos: ${formatirajBrojSaTackom(iznosVal)} RSD`,
    iznos: iznosVal,
    ipsData: "K:PR|V:01|C:1|R:" + cRacun + "|N:" + imePrimaoca + "|I:RSD__IZNOS__|SF:289|S:uplata",
    nazivFajla: `ips-qr-${iznosVal}rsd.png`,
    tekstPoruke: `Iznos za uplatu: ${formatirajBrojSaTackom(iznosVal)} RSD.\nPrimalac: ${stanje.userName.trim()}\nRačun: ${racunZaPrikaz}`
  });
}

function azurirajValidacijuRacuna() {
  if (!validAccountBanner || !validAccountDisplay) return;
  const raw = stanje.userBank.trim();
  if (!raw) {
    validAccountBanner.style.display = "none";
    return;
  }
  const samoCifre = raw.replace(/\D/g, '');
  const cRacun = ocistiRacun(samoCifre);
  const prikaz = formatirajZaPrikaz(cRacun);
  validAccountDisplay.textContent = prikaz;
  validAccountBanner.style.display = "block";
}

function osveziProracune() {
  const sumaUkupno = stanje.vRacun + stanje.vDostava;
  if (sumaUkupnoDisplay) {
    sumaUkupnoDisplay.textContent = formatirajBrojSaTackom(sumaUkupno) + " RSD";
  }

  let validnaPodelaFlag = false;

  if (stanje.metoda === "Ravnopravno") {
    if (stanje.brojLjudi > 1 && sumaUkupno > 0) {
      const poOsobi = sumaUkupno / stanje.brojLjudi;
      const poOsobiZaokruzeno = Math.round(poOsobi);
      if (poOsobiDisplay) {
        poOsobiDisplay.textContent = formatirajBrojSaTackom(poOsobiZaokruzeno) + " RSD";
      }
      if (infoRavnopravno) infoRavnopravno.style.display = "block";
      validnaPodelaFlag = true;
    } else {
      if (infoRavnopravno) infoRavnopravno.style.display = "none";
      validnaPodelaFlag = false;
    }
  } else {
    if (stanje.clanoviUcesnici.length > 0) {
      const brUcesnika = stanje.clanoviUcesnici.length;
      const fiksnaDostava = stanje.vDostava / brUcesnika;
      if (dostavaPoOsobiDisplay) {
        dostavaPoOsobiDisplay.textContent = formatirajBrojSaTackom(Math.round(fiksnaDostava)) + " RSD";
      }
      if (dostavaInfoBox) dostavaInfoBox.style.display = "block";
      if (btnObrisiListu) btnObrisiListu.style.display = "block";

      let trenutnaSuma = 0;
      stanje.clanoviUcesnici.forEach(o => {
        trenutnaSuma += (stanje.rucniIznosi[o] || 0);
      });

      const ostatak = sumaUkupno - trenutnaSuma;
      if (Math.abs(ostatak) < 0.01 && sumaUkupno > 0) {
        if (statusRazlikeContainer) {
          statusRazlikeContainer.innerHTML = `<div class="info-box">Izbori su potpuno izbalansirani!</div>`;
        }
        validnaPodelaFlag = true;
      } else if (ostatak > 0) {
        if (statusRazlikeContainer) {
          statusRazlikeContainer.innerHTML = `<div class="warning-box">Preostalo: <strong>${formatirajBrojSaTackom(ostatak)} RSD</strong></div>`;
        }
        validnaPodelaFlag = false;
      } else {
        if (statusRazlikeContainer) {
          statusRazlikeContainer.innerHTML = `<div class="error-box">Višak: <strong>${formatirajBrojSaTackom(Math.abs(ostatak))} RSD</strong></div>`;
        }
        validnaPodelaFlag = false;
      }
    } else {
      if (dostavaInfoBox) dostavaInfoBox.style.display = "none";
      if (btnObrisiListu) btnObrisiListu.style.display = "none";
      if (statusRazlikeContainer) statusRazlikeContainer.innerHTML = "";
      validnaPodelaFlag = false;
    }
  }

  if (btnGenerisiQR) {
    if (validnaPodelaFlag && sumaUkupno > 0 && stanje.userName.trim() && stanje.userBank.trim()) {
      btnGenerisiQR.style.display = "block";
    } else {
      btnGenerisiQR.style.display = "none";
      if (!brzoKreiranjePanel || brzoKreiranjePanel.style.display === "none") {
        qrRezultatiContainer.innerHTML = "";
      }
    }
  }
}

function renderujRucneUcesnike() {
  if (!listaUcesnikaContainer) return;
  listaUcesnikaContainer.innerHTML = "";
  stanje.clanoviUcesnici.forEach(o => {
    const row = document.createElement("div");
    row.className = "participant-row";

    const nameDiv = document.createElement("div");
    nameDiv.className = "participant-name";
    nameDiv.textContent = o + ":";

    const inputNum = document.createElement("input");
    inputNum.type = "text";
    inputNum.inputMode = "numeric";
    inputNum.className = "participant-input";
    inputNum.placeholder = "0";
    inputNum.value = stanje.rucniIznosi[o] ? stanje.rucniIznosi[o] : "";
    inputNum.addEventListener("input", (e) => {
      stanje.rucniIznosi[o] = parseFloat(e.target.value) || 0;
      osveziProracune();
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "participant-delete";
    deleteBtn.textContent = "❌";
    deleteBtn.title = "Ukloni " + o;
    deleteBtn.addEventListener("click", () => {
      stanje.clanoviUcesnici = stanje.clanoviUcesnici.filter(item => item !== o);
      delete stanje.rucniIznosi[o];
      renderujRucneUcesnike();
      osveziProracune();
    });

    row.appendChild(nameDiv);
    row.appendChild(inputNum);
    row.appendChild(deleteBtn);
    listaUcesnikaContainer.appendChild(row);
  });
}

function proveriGlavniQRUslov() {
  osveziProracune();
}

function generisiQRKodove() {
  qrRezultatiContainer.innerHTML = "";
  const sumaUkupno = stanje.vRacun + stanje.vDostava;
  const cRacun = ocistiRacun(stanje.userBank);
  const racunZaPrikaz = formatirajZaPrikaz(cRacun);
  const imePrimaoca = ukloniKvacice(stanje.userName.trim());

  if (!imePrimaoca || !cRacun) {
    alert("⚠️ Popuni podatke o primaocu na vrhu strane!");
    return;
  }

  if (stanje.metoda === "Ravnopravno") {
    const poOsobi = Math.round(sumaUkupno / stanje.brojLjudi);
    kreirajQRKarticu({
      naslov: `Iznos: ${formatirajBrojSaTackom(poOsobi)} RSD`,
      iznos: poOsobi,
      ipsData: "K:PR|V:01|C:1|R:" + cRacun + "|N:" + imePrimaoca + "|I:RSD__IZNOS__|SF:289|S:podela",
      nazivFajla: `ips-qr-zajednicki-${poOsobi}rsd.png`,
      tekstPoruke: `Tvoj deo iznosi ${formatirajBrojSaTackom(poOsobi)} RSD.\nPrimalac: ${stanje.userName.trim()}\nRačun: ${racunZaPrikaz}`
    });
  } else {
    for (const [ime, dug] of Object.entries(stanje.rucniIznosi)) {
      if (dug > 0) {
        const cistIme = ukloniKvacice(ime);
        kreirajQRKarticu({
          naslov: `${ime} - ${formatirajBrojSaTackom(dug)} RSD`,
          iznos: dug,
          ipsData: "K:PR|V:01|C:1|R:" + cRacun + "|N:" + imePrimaoca + "|I:RSD__IZNOS__|SF:289|S:podela-" + cistIme,
          nazivFajla: `ips-qr-${cistIme.toLowerCase()}-${dug}rsd.png`,
          tekstPoruke: `Ćao ${ime}, tvoj deo iznosi ${formatirajBrojSaTackom(dug)} RSD.\nPrimalac: ${stanje.userName.trim()}\nRačun: ${racunZaPrikaz}`
        });
      }
    }
  }
}

ucitajPrimaoca();
