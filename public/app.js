const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const elements = {
  yearList: document.querySelector("#yearList"),
  yearPills: document.querySelector("#yearPills"),
  monthsGrid: document.querySelector("#monthsGrid"),
  emptyState: document.querySelector("#emptyState"),
  photoCount: document.querySelector("#photoCount"),
  yearCount: document.querySelector("#yearCount"),
  photoTotal: document.querySelector("#photoTotal"),
  pageTitle: document.querySelector("#pageTitle"),
  pageSubtitle: document.querySelector("#pageSubtitle"),
  monthsHeading: document.querySelector("#monthsHeading"),
  monthsHint: document.querySelector("#monthsHint"),
  breadcrumbCurrent: document.querySelector("#breadcrumbCurrent"),
  syncLabel: document.querySelector("#syncLabel"),
  viewer: document.querySelector("#viewer"),
  slideTrack: document.querySelector("#slideTrack"),
  filmstrip: document.querySelector("#filmstrip"),
  viewerDate: document.querySelector("#viewerDate"),
  viewerCounter: document.querySelector("#viewerCounter"),
  toast: document.querySelector("#toast"),
};
let gallery = { years: [] };
let selectedYear = "all";
let activePhotos = [];
let activeIndex = 0;
let activeMonth = 1;
let activeMonthYear = 0;
let toastTimer;
let refreshTimer;

function allPhotos() {
  return gallery.years.flatMap(({ year, months }) =>
    months.flatMap(({ number, photos }) => photos.map((photo) => ({ ...photo, year, month: number }))),
  );
}

function photosForYear(year) {
  return year === "all" ? allPhotos() : allPhotos().filter((photo) => photo.year === Number(year));
}

function formatMonthDate(year, month) {
  return `${monthNames[month - 1]} ${year}`;
}

function createYearButton(year, total, className) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.dataset.year = String(year);
  if (className === "year-item") {
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M7.5 3v4M16.5 3v4M4 9.5h16"/></svg><span>${year}</span><small>${total}</small>`;
  } else {
    button.textContent = year;
  }
  button.addEventListener("click", () => selectYear(year));
  return button;
}

function renderYears() {
  elements.yearList.replaceChildren();
  elements.yearPills.replaceChildren();
  document.querySelector("#allPhotosButton").classList.toggle("active", selectedYear === "all");
  for (const { year, months } of gallery.years) {
    const total = months.reduce((count, month) => count + month.photos.length, 0);
    elements.yearList.append(createYearButton(year, total, `year-item${selectedYear === year ? " selected" : ""}`));
    elements.yearPills.append(createYearButton(year, total, `year-pill${selectedYear === year ? " selected" : ""}`));
  }
  document.querySelectorAll(".year-filter > .year-pill").forEach((button) => {
    button.classList.toggle("selected", selectedYear === "all");
  });
}

function selectYear(year) {
  selectedYear = year;
  renderYears();
  renderMonths();
}

function renderMonths() {
  const visibleYears = selectedYear === "all"
    ? gallery.years
    : gallery.years.filter(({ year }) => year === Number(selectedYear));
  const photos = photosForYear(selectedYear);
  elements.pageTitle.innerHTML = selectedYear === "all"
    ? 'Your moments<span class="title-period">.</span>'
    : `${selectedYear}<span class="title-period">.</span>`;
  elements.pageSubtitle.textContent = selectedYear === "all"
    ? "Every chapter of your story, all in one place."
    : `A year full of moments worth remembering.`;
  elements.breadcrumbCurrent.textContent = selectedYear === "all" ? "All photos" : selectedYear;
  elements.monthsHeading.textContent = selectedYear === "all" ? "Explore by month" : `The months of ${selectedYear}`;
  elements.monthsHint.textContent = selectedYear === "all"
    ? "Choose a month to step back into the moment."
    : "Pick a month and relive the little things.";
  elements.photoTotal.textContent = photos.length ? `${photos.length} ${photos.length === 1 ? "photo" : "photos"}` : "";
  elements.photoCount.textContent = photos.length.toLocaleString();
  elements.yearCount.textContent = gallery.years.length.toString().padStart(2, "0");

  const months = visibleYears.flatMap(({ year, months }) =>
    months.map((month) => ({ ...month, year })),
  ).sort((a, b) => b.year - a.year || b.number - a.number);

  elements.monthsGrid.replaceChildren();
  for (const month of months) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "month-card";
    card.setAttribute("aria-label", `${monthNames[month.number - 1]} ${month.year}, ${month.photos.length} photos`);
    const cover = month.photos[month.photos.length - 1];
    card.innerHTML = `<div class="month-cover"><img src="${cover.url}" alt="" loading="lazy"><span class="cover-overlay"></span><span class="month-cover-count">${month.photos.length} ${month.photos.length === 1 ? "photo" : "photos"}</span></div><div class="month-card-caption"><strong>${monthNames[month.number - 1]}</strong><span>${month.year}</span></div>`;
    const image = card.querySelector("img");
    image.addEventListener("load", () => image.classList.add("loaded"), { once: true });
    image.addEventListener("error", () => card.remove(), { once: true });
    card.addEventListener("click", () => openViewer(month.year, month.number, month.photos));
    elements.monthsGrid.append(card);
  }
  elements.emptyState.hidden = months.length > 0;
  elements.monthsGrid.hidden = months.length === 0;
}

function updateViewer() {
  const slides = [...elements.slideTrack.children];
  const offset = slides[activeIndex]?.offsetLeft ?? 0;
  const centeredOffset = offset + (slides[activeIndex]?.offsetWidth ?? 0) / 2 - elements.viewerStage.clientWidth / 2;
  elements.slideTrack.style.transform = `translateX(${-centeredOffset}px)`;
  slides.forEach((slide, index) => slide.classList.toggle("active", index === activeIndex));
  [...elements.filmstrip.children].forEach((button, index) => {
    button.classList.toggle("active", index === activeIndex);
    if (index === activeIndex) button.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  });
  elements.viewerDate.textContent = formatMonthDate(activeMonthYear, activeMonth);
  elements.viewerCounter.textContent = `${String(activeIndex + 1).padStart(2, "0")} / ${String(activePhotos.length).padStart(2, "0")}`;
  document.querySelector("#previousPhoto").disabled = activeIndex === 0;
  document.querySelector("#nextPhoto").disabled = activeIndex === activePhotos.length - 1;
}

function openViewer(year, month, photos) {
  activePhotos = photos;
  activeIndex = 0;
  activeMonth = month;
  activeMonthYear = year;
  elements.slideTrack.replaceChildren();
  elements.filmstrip.replaceChildren();
  photos.forEach((photo, index) => {
    const slide = document.createElement("div");
    slide.className = "slide";
    const image = document.createElement("img");
    image.src = photo.url;
    image.alt = photo.name;
    image.decoding = "async";
    image.draggable = false;
    slide.append(image);
    elements.slideTrack.append(slide);

    const thumbnail = document.createElement("button");
    thumbnail.type = "button";
    thumbnail.setAttribute("aria-label", `View photo ${index + 1}`);
    const thumbImage = document.createElement("img");
    thumbImage.src = photo.url;
    thumbImage.alt = "";
    thumbImage.loading = "lazy";
    thumbnail.append(thumbImage);
    thumbnail.addEventListener("click", () => {
      activeIndex = index;
      updateViewer();
    });
    elements.filmstrip.append(thumbnail);
  });
  elements.viewer.classList.add("open");
  elements.viewer.setAttribute("aria-hidden", "false");
  document.body.classList.add("viewer-open");
  history.pushState({ viewer: true }, "");
  requestAnimationFrame(updateViewer);
  document.querySelector("#closeViewer").focus();
  preloadNearby();
}

function preloadNearby() {
  for (const index of [activeIndex - 1, activeIndex + 1]) {
    const photo = activePhotos[index];
    if (photo) {
      const image = new Image();
      image.src = photo.url;
    }
  }
}

function navigate(direction) {
  const nextIndex = activeIndex + direction;
  if (nextIndex < 0 || nextIndex >= activePhotos.length) return;
  activeIndex = nextIndex;
  updateViewer();
  preloadNearby();
}

function closeViewer(fromHistory = false) {
  if (!elements.viewer.classList.contains("open")) return;
  elements.viewer.classList.remove("open");
  elements.viewer.setAttribute("aria-hidden", "true");
  document.body.classList.remove("viewer-open");
  if (!fromHistory && history.state?.viewer) history.back();
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 3000);
}

async function refreshGallery(quiet = false) {
  try {
    const response = await fetch("/api/gallery", { cache: "no-store" });
    if (!response.ok) throw new Error(`Gallery request failed (${response.status})`);
    const nextGallery = await response.json();
    const changed = JSON.stringify(gallery) !== JSON.stringify(nextGallery);
    gallery = nextGallery;
    if (selectedYear !== "all" && !gallery.years.some(({ year }) => year === Number(selectedYear))) {
      selectedYear = "all";
    }
    renderYears();
    renderMonths();
    elements.syncLabel.textContent = "Up to date";
    if (!quiet) showToast(changed ? "Your gallery is up to date." : "Your gallery is already up to date.");
  } catch (error) {
    console.error(error);
    elements.syncLabel.textContent = "Can’t connect";
    if (!quiet) showToast("Couldn’t refresh. Check that the gallery server is running.");
  }
}

document.querySelector("#allPhotosButton").addEventListener("click", () => selectYear("all"));
document.querySelector("#refreshButton").addEventListener("click", () => refreshGallery());
document.querySelector("#previousPhoto").addEventListener("click", () => navigate(-1));
document.querySelector("#nextPhoto").addEventListener("click", () => navigate(1));
document.querySelector("#closeViewer").addEventListener("click", () => closeViewer());
document.querySelector("#fullscreenButton").addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) await elements.viewer.requestFullscreen();
    else await document.exitFullscreen();
  } catch (error) {
    console.error("Could not toggle fullscreen:", error);
    showToast("Fullscreen isn’t available in this browser.");
  }
});
elements.viewer.addEventListener("click", (event) => {
  if (event.target === elements.viewer || event.target === document.querySelector("#viewerStage")) closeViewer();
});
window.addEventListener("keydown", (event) => {
  if (!elements.viewer.classList.contains("open")) return;
  if (event.key === "Escape") closeViewer();
  if (event.key === "ArrowLeft") navigate(-1);
  if (event.key === "ArrowRight") navigate(1);
});
window.addEventListener("popstate", () => closeViewer(true));
window.addEventListener("resize", () => {
  if (elements.viewer.classList.contains("open")) requestAnimationFrame(updateViewer);
});
refreshGallery(true);
refreshTimer = setInterval(() => refreshGallery(true), 20_000);
window.addEventListener("pagehide", () => clearInterval(refreshTimer), { once: true });
