(function () {
  "use strict";

  const STORAGE_KEY = "harborview_clinic_appointments_v3";
  const PREVIOUS_STORAGE_KEY = "harborview_clinic_appointments_v2";
  const LEGACY_STORAGE_KEY = "harborview_clinic_appointments_v1";
  const THEME_STORAGE_KEY = "harborview_clinic_theme";
  const VALID_SCREENS = ["home", "book", "appointments", "doctors", "timetable"];

  const DOCTORS = [
    {
      id: "dr-mehta",
      name: "Dr. Ananya Mehta",
      specialty: "General Physician",
      department: "General Medicine",
      fee: 500,
      initials: "AM",
      credentials: "MBBS, MD · Room 102",
      bio: "Primary family medicine, preventive health checkups, fever and seasonal care, and ongoing blood pressure and diabetes management."
    },
    {
      id: "dr-kapoor",
      name: "Dr. Rohan Kapoor",
      specialty: "Pediatrician",
      department: "Pediatrics",
      fee: 650,
      initials: "RK",
      credentials: "MBBS, MD Pediatrics · Room 105",
      bio: "Gentle care for infants, toddlers, and teens including growth tracking, routine immunizations, nutrition advice, and childhood infections."
    },
    {
      id: "dr-nair",
      name: "Dr. Priya Nair",
      specialty: "Dermatologist",
      department: "Dermatology",
      fee: 750,
      initials: "PN",
      credentials: "MBBS, MD Dermatology · Room 201",
      bio: "Evidence-based care for skin allergies, eczema, acne, sun damage, nail concerns, and scalp consultations for all ages."
    },
    {
      id: "dr-fernandes",
      name: "Dr. David Fernandes",
      specialty: "Orthopedic Specialist",
      department: "Orthopedics",
      fee: 850,
      initials: "DF",
      credentials: "MBBS, MS Orthopedics · Room 204",
      bio: "Evaluation and non-surgical recovery plans for joint stiffness, sprains, sports injuries, back pain, and posture ergonomics."
    },
    {
      id: "dr-rao",
      name: "Dr. Kavita Rao",
      specialty: "Cardiologist",
      department: "Cardiology",
      fee: 1000,
      initials: "KR",
      credentials: "MBBS, DM Cardiology · Room 301",
      bio: "Preventive heart health assessments, ECG review, hypertension and cholesterol management, and chest discomfort evaluation."
    },
    {
      id: "dr-sethi",
      name: "Dr. Siddharth Sethi",
      specialty: "ENT Specialist",
      department: "ENT & Hearing",
      fee: 700,
      initials: "SS",
      credentials: "MBBS, MS ENT · Room 206",
      bio: "Diagnosis and care for sinus congestion, ear infections, throat discomfort, seasonal nasal allergies, and hearing checks."
    },
    {
      id: "dr-banerjee",
      name: "Dr. Mira Banerjee",
      specialty: "Ophthalmologist",
      department: "Eye Care",
      fee: 750,
      initials: "MB",
      credentials: "MBBS, MS Ophthalmology · Room 108",
      bio: "Comprehensive eye exams, digital eye strain and dry eye relief, vision prescription checks, and retinal health screening."
    }
  ];

  const LUNCH_SLOTS = new Set(["13:00", "13:30"]);

  // 30-minute slots from 9:00 AM to 5:00 PM (last slot 4:30 PM)
  const TIME_SLOTS = (function buildTimeSlots() {
    const slots = [];
    for (let minutes = 9 * 60; minutes <= 16 * 60 + 30; minutes += 30) {
      const hour24 = Math.floor(minutes / 60);
      const min = minutes % 60;
      const time24 = `${String(hour24).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
      const period = hour24 >= 12 ? "PM" : "AM";
      const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
      const label = `${hour12}:${String(min).padStart(2, "0")} ${period}`;
      slots.push({
        time24,
        label,
        isLunch: LUNCH_SLOTS.has(time24)
      });
    }
    return slots;
  })();

  const SLOT_MAP = new Map(TIME_SLOTS.map((slot) => [slot.time24, slot]));

  // Local date utilities (store YYYY-MM-DD, construct local Date from parts)
  function formatDateString(dateObj) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, "0");
    const day = String(dateObj.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getTodayDateString() {
    return formatDateString(new Date());
  }

  function parseLocalDate(dateStr) {
    if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return null;
    }
    const parts = dateStr.split("-").map(Number);
    const year = parts[0];
    const month = parts[1];
    const day = parts[2];
    const dateObj = new Date(year, month - 1, day);
    if (
      dateObj.getFullYear() !== year ||
      dateObj.getMonth() !== month - 1 ||
      dateObj.getDate() !== day
    ) {
      return null;
    }
    return dateObj;
  }

  function buildSlotDateTime(dateStr, time24) {
    const dateObj = parseLocalDate(dateStr);
    if (!dateObj || typeof time24 !== "string" || !/^\d{2}:\d{2}$/.test(time24)) {
      return null;
    }
    const [hour, minute] = time24.split(":").map(Number);
    return new Date(
      dateObj.getFullYear(),
      dateObj.getMonth(),
      dateObj.getDate(),
      hour,
      minute,
      0,
      0
    );
  }

  function addDaysToDateString(dateStr, days) {
    const base = parseLocalDate(dateStr) || new Date();
    const shifted = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
    return formatDateString(shifted);
  }

  function isSunday(dateStr) {
    const dateObj = parseLocalDate(dateStr);
    return dateObj ? dateObj.getDay() === 0 : false;
  }

  function formatReadableDate(dateStr) {
    const dateObj = parseLocalDate(dateStr);
    if (!dateObj) return dateStr;
    return dateObj.toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function normalizePhone(rawPhone) {
    let cleaned = String(rawPhone || "")
      .trim()
      .replace(/[\s\-().]/g, "");
    if (cleaned.startsWith("+91")) {
      cleaned = cleaned.slice(3);
    }
    return cleaned;
  }

  function formatPhoneDisplay(tenDigitPhone) {
    if (!/^\d{10}$/.test(tenDigitPhone)) return tenDigitPhone;
    return `${tenDigitPhone.slice(0, 5)} ${tenDigitPhone.slice(5)}`;
  }

  function getDoctorById(doctorId) {
    return DOCTORS.find((doc) => doc.id === doctorId) || null;
  }

  function generateBookingCode(existingAppointments) {
    const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    const used = new Set(
      (existingAppointments || []).map((appt) => appt.bookingCode).filter(Boolean)
    );
    for (let attempt = 0; attempt < 50; attempt += 1) {
      let suffix = "";
      for (let i = 0; i < 4; i += 1) {
        suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
      const code = `AH-${suffix}`;
      if (!used.has(code)) return code;
    }
    return `AH-${String(Date.now()).slice(-4)}`;
  }

  function formatFee(amount) {
    return `₹${amount}`;
  }

  function getDoctorFee(doctorId) {
    const doc = getDoctorById(doctorId);
    return doc ? doc.fee : 500;
  }

  function getNextClinicDates(count) {
    const dates = [];
    let offset = 0;
    const todayStr = getTodayDateString();
    while (dates.length < count && offset < 20) {
      const candidate = addDaysToDateString(todayStr, offset);
      if (!isSunday(candidate)) {
        dates.push(candidate);
      }
      offset += 1;
    }
    return dates;
  }

  function buildInitialSeedAppointments() {
    const clinicDays = getNextClinicDates(4);
    const d0 = clinicDays[0] || getTodayDateString();
    const d1 = clinicDays[1] || d0;
    const d2 = clinicDays[2] || d1;
    const d3 = clinicDays[3] || d2;

    const samples = [
      {
        bookingCode: "AH-4M8P",
        patientName: "Meera Joshi",
        phone: "9820411234",
        doctorId: "dr-mehta",
        reason: "Annual health checkup",
        date: d0,
        slot: "10:00"
      },
      {
        bookingCode: "AH-7K2R",
        patientName: "Kabir Verma",
        phone: "9811544321",
        doctorId: "dr-kapoor",
        reason: "Routine vaccination follow-up",
        date: d0,
        slot: "11:30"
      },
      {
        bookingCode: "AH-9T5W",
        patientName: "Sneha Iyer",
        phone: "9845077890",
        doctorId: "dr-nair",
        reason: "Seasonal skin allergy",
        date: d0,
        slot: "15:30"
      },
      {
        bookingCode: "AH-5L9C",
        patientName: "Devansh Patel",
        phone: "9825011987",
        doctorId: "dr-rao",
        reason: "Blood pressure review",
        date: d0,
        slot: "12:00"
      },
      {
        bookingCode: "AH-1F7J",
        patientName: "Tanvi Deshpande",
        phone: "9764088321",
        doctorId: "dr-sethi",
        reason: "",
        date: d0,
        slot: "16:30"
      },
      {
        bookingCode: "AH-3N6Q",
        patientName: "Vikram Kulkarni",
        phone: "9765233410",
        doctorId: "dr-fernandes",
        reason: "Knee stiffness after running",
        date: d1,
        slot: "09:30"
      },
      {
        bookingCode: "AH-6B9X",
        patientName: "Neha Deshmukh",
        phone: "9890122345",
        doctorId: "dr-nair",
        reason: "",
        date: d1,
        slot: "11:00"
      },
      {
        bookingCode: "AH-2P4H",
        patientName: "Arjun Malhotra",
        phone: "9833166789",
        doctorId: "dr-mehta",
        reason: "Mild fever and fatigue",
        date: d1,
        slot: "14:30"
      },
      {
        bookingCode: "AH-8Z4N",
        patientName: "Anjali Menon",
        phone: "9847055612",
        doctorId: "dr-banerjee",
        reason: "Vision checkup and dry eyes",
        date: d1,
        slot: "10:30"
      },
      {
        bookingCode: "AH-4Q2M",
        patientName: "Suresh Subramanian",
        phone: "9884033199",
        doctorId: "dr-rao",
        reason: "ECG consultation",
        date: d1,
        slot: "15:00"
      },
      {
        bookingCode: "AH-8D3V",
        patientName: "Riya Chatterjee",
        phone: "9871099456",
        doctorId: "dr-kapoor",
        reason: "",
        date: d2,
        slot: "16:00"
      },
      {
        bookingCode: "AH-6Y1T",
        patientName: "Harshvardhan Singh",
        phone: "9810277451",
        doctorId: "dr-sethi",
        reason: "Sinus congestion",
        date: d2,
        slot: "09:00"
      },
      {
        bookingCode: "AH-9C8G",
        patientName: "Pooja Krishnan",
        phone: "9840911675",
        doctorId: "dr-banerjee",
        reason: "Prescription lens renewal",
        date: d2,
        slot: "12:30"
      },
      {
        bookingCode: "AH-2W5K",
        patientName: "Nikhil Sengupta",
        phone: "9830144820",
        doctorId: "dr-fernandes",
        reason: "Lower back posture check",
        date: d3,
        slot: "14:00"
      }
    ];

    return samples.map((entry, index) => ({
      id: `${entry.date}_${entry.slot}_${entry.doctorId}_seed_${index}`,
      bookingCode: entry.bookingCode,
      patientName: entry.patientName,
      phone: entry.phone,
      doctorId: entry.doctorId,
      fee: getDoctorFee(entry.doctorId),
      reason: entry.reason || "",
      date: entry.date,
      slot: entry.slot,
      createdAt: new Date().toISOString()
    }));
  }

  function sanitizeAppointmentList(list) {
    if (!Array.isArray(list)) return [];
    const valid = list.filter(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.patientName === "string" &&
        typeof item.phone === "string" &&
        typeof item.doctorId === "string" &&
        typeof item.date === "string" &&
        typeof item.slot === "string" &&
        Boolean(parseLocalDate(item.date)) &&
        SLOT_MAP.has(item.slot)
    );
    valid.forEach((item) => {
      if (!item.bookingCode || typeof item.bookingCode !== "string") {
        item.bookingCode = generateBookingCode(valid);
      }
      if (typeof item.fee !== "number" || item.fee <= 0) {
        item.fee = getDoctorFee(item.doctorId);
      }
      if (typeof item.reason !== "string") {
        item.reason = "";
      }
    });
    return valid;
  }

  function loadAppointments() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw !== null) {
        return sanitizeAppointmentList(JSON.parse(raw));
      }

      const seeded = buildInitialSeedAppointments();
      const userCustom = [];

      [PREVIOUS_STORAGE_KEY, LEGACY_STORAGE_KEY].forEach((oldKey) => {
        const oldRaw = localStorage.getItem(oldKey);
        if (!oldRaw) return;
        const parsedOld = sanitizeAppointmentList(JSON.parse(oldRaw));
        parsedOld.forEach((item) => {
          if (!item.id.includes("_seed_")) {
            const slotBusy = seeded.some(
              (s) => s.doctorId === item.doctorId && s.date === item.date && s.slot === item.slot
            );
            const patientBusy = seeded.some(
              (s) => s.phone === item.phone && s.date === item.date && s.slot === item.slot
            );
            if (!slotBusy && !patientBusy) {
              userCustom.push(item);
            }
          }
        });
      });

      const merged = seeded.concat(userCustom);
      saveAppointments(merged);
      return merged;
    } catch (_err) {
      return buildInitialSeedAppointments();
    }
  }

  function saveAppointments(appointments) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
    } catch (_err) {
      // Ignore storage errors in restricted environments
    }
  }

  // DOM References — every ID and static class exists in index.html
  const themeToggleBtnEl = document.getElementById("theme-toggle-btn");
  const themeIconSunEl = document.getElementById("theme-icon-sun");
  const themeIconMoonEl = document.getElementById("theme-icon-moon");
  const themeToggleLabelEl = document.getElementById("theme-toggle-label");
  const mobileMenuBtnEl = document.getElementById("mobile-menu-btn");
  const primaryNavEl = document.getElementById("primary-nav");

  const screenEls = {
    home: document.getElementById("screen-home"),
    book: document.getElementById("screen-book"),
    appointments: document.getElementById("screen-appointments"),
    doctors: document.getElementById("screen-doctors"),
    timetable: document.getElementById("screen-timetable")
  };

  // Home screen elements
  const homeSummaryTodayEl = document.getElementById("home-summary-today");
  const homeSummaryUpcomingEl = document.getElementById("home-summary-upcoming");
  const homeNextSlotsGridEl = document.getElementById("home-next-slots-grid");

  // Book screen elements
  const rescheduleBannerEl = document.getElementById("reschedule-banner");
  const rescheduleBannerTextEl = document.getElementById("reschedule-banner-text");
  const cancelRescheduleBtnEl = document.getElementById("cancel-reschedule-btn");

  const doctorGridEl = document.getElementById("doctor-grid");
  const scheduleDoctorLabelEl = document.getElementById("schedule-doctor-label");
  const scheduleDateInputEl = document.getElementById("schedule-date-input");
  const btnTodayEl = document.getElementById("btn-today");
  const btnTomorrowEl = document.getElementById("btn-tomorrow");
  const scheduleNoticeEl = document.getElementById("schedule-notice");
  const slotGridEl = document.getElementById("slot-grid");

  const bookingFormTitleEl = document.getElementById("booking-form-title");
  const bookingFormEl = document.getElementById("booking-form");
  const patientNameInputEl = document.getElementById("patient-name");
  const patientPhoneInputEl = document.getElementById("patient-phone");
  const doctorSelectEl = document.getElementById("doctor-select");
  const appointmentDateInputEl = document.getElementById("appointment-date");
  const slotSelectEl = document.getElementById("slot-select");
  const visitReasonInputEl = document.getElementById("visit-reason");
  const bookingFeeAmountEl = document.getElementById("booking-fee-amount");
  const formFeedbackEl = document.getElementById("form-feedback");
  const submitBookingBtnEl = document.getElementById("submit-booking-btn");
  const clearFormBtnEl = document.getElementById("clear-form-btn");

  const confirmationCardEl = document.getElementById("booking-confirmation-card");
  const confirmBookingIdEl = document.getElementById("confirm-booking-id");
  const confirmPatientEl = document.getElementById("confirm-patient");
  const confirmDoctorEl = document.getElementById("confirm-doctor");
  const confirmDatetimeEl = document.getElementById("confirm-datetime");
  const confirmReasonEl = document.getElementById("confirm-reason");
  const confirmFeeEl = document.getElementById("confirm-fee");
  const copyReceiptBtnEl = document.getElementById("copy-receipt-btn");
  const downloadReceiptBtnEl = document.getElementById("download-receipt-btn");
  const confirmNewBookingBtnEl = document.getElementById("confirm-new-booking-btn");

  // Appointments screen elements
  const appointmentsCountLabelEl = document.getElementById("appointments-count-label");
  const appointmentSearchEl = document.getElementById("appointment-search");
  const filterTabsEl = document.getElementById("filter-tabs");
  const filterDoctorSelectEl = document.getElementById("filter-doctor-select");
  const appointmentsListEl = document.getElementById("appointments-list");

  // Doctors screen elements
  const doctorsCountLabelEl = document.getElementById("doctors-count-label");
  const doctorsSpecialtyFilterEl = document.getElementById("doctors-specialty-filter");
  const doctorsProfileGridEl = document.getElementById("doctors-profile-grid");

  // Timetable screen elements
  const timetableDateLabelEl = document.getElementById("timetable-date-label");
  const timetableDateInputEl = document.getElementById("timetable-date-input");
  const timetableBtnTodayEl = document.getElementById("timetable-btn-today");
  const timetableBtnTomorrowEl = document.getElementById("timetable-btn-tomorrow");
  const timetableNoticeEl = document.getElementById("timetable-notice");
  const timetableHeadEl = document.getElementById("timetable-head");
  const timetableBodyEl = document.getElementById("timetable-body");

  const state = {
    appointments: loadAppointments(),
    currentScreen: "home",
    selectedDoctorId: DOCTORS[0].id,
    selectedDate: getTodayDateString(),
    selectedSlot: "",
    timetableDate: getTodayDateString(),
    appointmentFilter: "upcoming",
    appointmentDoctorFilter: "all",
    appointmentSearchQuery: "",
    doctorsSpecialtyFilter: "all",
    pendingCancelId: null,
    reschedulingId: null,
    lastBookedAppointment: null
  };

  function getAppointmentForDoctorSlot(doctorId, dateStr, time24, excludeAppointmentId) {
    return (
      state.appointments.find(
        (appt) =>
          appt.id !== excludeAppointmentId &&
          appt.doctorId === doctorId &&
          appt.date === dateStr &&
          appt.slot === time24
      ) || null
    );
  }

  function getSlotState(doctorId, dateStr, time24, now, excludeAppointmentId) {
    const slotInfo = SLOT_MAP.get(time24);
    if (!slotInfo) {
      return { status: "unavailable", label: "Unavailable", clickable: false };
    }

    if (slotInfo.isLunch) {
      return { status: "lunch", label: "Lunch break", clickable: false };
    }

    const existing = getAppointmentForDoctorSlot(
      doctorId,
      dateStr,
      time24,
      excludeAppointmentId
    );
    if (existing) {
      return {
        status: "booked",
        label: "Booked",
        appointment: existing,
        clickable: false
      };
    }

    const parsedDate = parseLocalDate(dateStr);
    if (!parsedDate) {
      return { status: "unavailable", label: "Invalid date", clickable: false };
    }

    if (isSunday(dateStr)) {
      return { status: "unavailable", label: "Closed (Sun)", clickable: false };
    }

    const todayStr = formatDateString(now);
    const slotDateTime = buildSlotDateTime(dateStr, time24);
    if (dateStr < todayStr || !slotDateTime || slotDateTime <= now) {
      return { status: "passed", label: "Passed", clickable: false };
    }

    return { status: "free", label: "Free", clickable: true };
  }

  function findNextFreeSlotForDoctor(doctorId, now) {
    const todayStr = formatDateString(now);
    for (let offset = 0; offset <= 14; offset += 1) {
      const candidateDate = addDaysToDateString(todayStr, offset);
      if (isSunday(candidateDate)) continue;
      for (let i = 0; i < TIME_SLOTS.length; i += 1) {
        const slot = TIME_SLOTS[i];
        const slotState = getSlotState(doctorId, candidateDate, slot.time24, now, null);
        if (slotState.status === "free") {
          return {
            date: candidateDate,
            time24: slot.time24,
            label: slot.label,
            dayLabel: offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : formatReadableDate(candidateDate)
          };
        }
      }
    }
    return null;
  }

  // Routing & Navigation
  function resolveScreenFromHash() {
    const raw = window.location.hash.replace(/^#/, "").trim().toLowerCase();
    return VALID_SCREENS.includes(raw) ? raw : "home";
  }

  function closeMobileMenu() {
    primaryNavEl.classList.remove("is-open");
    mobileMenuBtnEl.setAttribute("aria-expanded", "false");
  }

  function applyActiveScreen(screenName, scrollToTop) {
    const targetScreen = VALID_SCREENS.includes(screenName) ? screenName : "home";
    state.currentScreen = targetScreen;

    VALID_SCREENS.forEach((key) => {
      const el = screenEls[key];
      if (!el) return;
      el.classList.toggle("is-hidden", key !== targetScreen);
    });

    primaryNavEl.querySelectorAll(".nav-link").forEach((link) => {
      const isActive = link.dataset.screen === targetScreen;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    closeMobileMenu();
    renderCurrentScreen();

    if (scrollToTop) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  function navigateToScreen(screenName) {
    const target = VALID_SCREENS.includes(screenName) ? screenName : "home";
    if (window.location.hash === `#${target}`) {
      applyActiveScreen(target, true);
    } else {
      window.location.hash = `#${target}`;
    }
  }

  // Form feedback & confirmation card helpers
  function clearFieldInvalidStates() {
    patientNameInputEl.classList.remove("is-invalid");
    patientPhoneInputEl.classList.remove("is-invalid");
    doctorSelectEl.classList.remove("is-invalid");
    appointmentDateInputEl.classList.remove("is-invalid");
    slotSelectEl.classList.remove("is-invalid");
  }

  function showFormFeedback(type, message, invalidElement) {
    clearFieldInvalidStates();
    if (invalidElement) {
      invalidElement.classList.add("is-invalid");
      invalidElement.focus();
    }
    formFeedbackEl.textContent = message;
    formFeedbackEl.classList.remove("is-hidden", "is-error", "is-success");
    formFeedbackEl.classList.add(type === "error" ? "is-error" : "is-success");
  }

  function hideFormFeedback() {
    clearFieldInvalidStates();
    formFeedbackEl.textContent = "";
    formFeedbackEl.classList.add("is-hidden");
    formFeedbackEl.classList.remove("is-error", "is-success");
  }

  function showConfirmationCard(appointment) {
    const doctor = getDoctorById(appointment.doctorId);
    const slotInfo = SLOT_MAP.get(appointment.slot);
    const feeAmount = typeof appointment.fee === "number" ? appointment.fee : getDoctorFee(appointment.doctorId);
    state.lastBookedAppointment = appointment;

    confirmBookingIdEl.textContent = appointment.bookingCode;
    confirmPatientEl.textContent = `${appointment.patientName} (${formatPhoneDisplay(appointment.phone)})`;
    confirmDoctorEl.textContent = doctor ? `${doctor.name} · ${doctor.specialty}` : appointment.doctorId;
    confirmDatetimeEl.textContent = `${formatReadableDate(appointment.date)} · ${slotInfo ? slotInfo.label : appointment.slot}`;
    confirmReasonEl.textContent = appointment.reason ? appointment.reason : "Not specified";
    confirmFeeEl.textContent = formatFee(feeAmount);

    copyReceiptBtnEl.textContent = "Copy Receipt";
    confirmationCardEl.classList.remove("is-hidden");
  }

  function hideConfirmationCard() {
    state.lastBookedAppointment = null;
    confirmationCardEl.classList.add("is-hidden");
  }

  function buildReceiptText(appointment) {
    const doctor = getDoctorById(appointment.doctorId);
    const slotInfo = SLOT_MAP.get(appointment.slot);
    const feeAmount = typeof appointment.fee === "number" ? appointment.fee : getDoctorFee(appointment.doctorId);
    return [
      "AURALIS HEALTH — APPOINTMENT RECEIPT",
      "----------------------------------------",
      `Booking ID : ${appointment.bookingCode}`,
      `Patient    : ${appointment.patientName}`,
      `Phone      : ${formatPhoneDisplay(appointment.phone)}`,
      `Doctor     : ${doctor ? `${doctor.name} (${doctor.specialty})` : appointment.doctorId}`,
      `Date       : ${formatReadableDate(appointment.date)} (${appointment.date})`,
      `Time Slot  : ${slotInfo ? slotInfo.label : appointment.slot} (30 mins)`,
      `Reason     : ${appointment.reason ? appointment.reason : "Not specified"}`,
      `Fee        : ${formatFee(feeAmount)}`,
      "Payment    : Pay At the Clinic",
      "Clinic Hrs : Mon–Sat, 9:00 AM – 5:00 PM",
      "----------------------------------------",
      "Please arrive 10 minutes before your visit."
    ].join("\n");
  }

  function copyReceiptToClipboard() {
    if (!state.lastBookedAppointment) return;
    const receiptText = buildReceiptText(state.lastBookedAppointment);

    function markCopied() {
      copyReceiptBtnEl.textContent = "Copied!";
      setTimeout(function () {
        copyReceiptBtnEl.textContent = "Copy Receipt";
      }, 2000);
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard
        .writeText(receiptText)
        .then(markCopied)
        .catch(function () {
          fallbackCopy(receiptText, markCopied);
        });
    } else {
      fallbackCopy(receiptText, markCopied);
    }
  }

  function fallbackCopy(text, onSuccess) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand("copy");
      onSuccess();
    } catch (_err) {
      copyReceiptBtnEl.textContent = "Copy unavailable";
    }
    document.body.removeChild(textarea);
  }

  function downloadReceiptFile() {
    if (!state.lastBookedAppointment) return;
    const appt = state.lastBookedAppointment;
    const receiptText = buildReceiptText(appt);
    const blob = new Blob([receiptText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `auralis-health-receipt-${appt.bookingCode}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 250);
  }

  // Reschedule helpers
  function updateRescheduleBanner() {
    if (!state.reschedulingId) {
      rescheduleBannerEl.classList.add("is-hidden");
      rescheduleBannerTextEl.textContent = "";
      bookingFormTitleEl.textContent = "2. Patient Details";
      submitBookingBtnEl.textContent = "Confirm Appointment";
      return;
    }

    const original = state.appointments.find((a) => a.id === state.reschedulingId);
    if (!original) {
      state.reschedulingId = null;
      updateRescheduleBanner();
      return;
    }

    const origDoc = getDoctorById(original.doctorId);
    const origSlot = SLOT_MAP.get(original.slot);
    rescheduleBannerTextEl.textContent = `${original.bookingCode} · ${original.patientName} (currently ${formatReadableDate(original.date)} at ${origSlot ? origSlot.label : original.slot} with ${origDoc ? origDoc.name : original.doctorId})`;
    rescheduleBannerEl.classList.remove("is-hidden");
    bookingFormTitleEl.textContent = "2. Reschedule Visit";
    submitBookingBtnEl.textContent = "Save Rescheduled Visit";
  }

  function startReschedule(appointmentId) {
    const target = state.appointments.find((a) => a.id === appointmentId);
    if (!target) return;

    state.reschedulingId = target.id;
    state.selectedDoctorId = target.doctorId;
    state.selectedDate = target.date;
    state.selectedSlot = target.slot;

    patientNameInputEl.value = target.patientName;
    patientPhoneInputEl.value = target.phone;
    visitReasonInputEl.value = target.reason || "";

    hideFormFeedback();
    hideConfirmationCard();
    updateRescheduleBanner();
    navigateToScreen("book");
  }

  function cancelRescheduleMode() {
    state.reschedulingId = null;
    patientNameInputEl.value = "";
    patientPhoneInputEl.value = "";
    visitReasonInputEl.value = "";
    state.selectedSlot = "";
    hideFormFeedback();
    updateRescheduleBanner();
    renderBookScreen();
  }

  // Populate static doctor & specialty dropdowns
  function populateDoctorDropdowns() {
    doctorSelectEl.innerHTML = "";
    filterDoctorSelectEl.innerHTML = "";
    doctorsSpecialtyFilterEl.innerHTML = "";

    const allOption = document.createElement("option");
    allOption.value = "all";
    allOption.textContent = "All Doctors";
    filterDoctorSelectEl.appendChild(allOption);

    const allSpecOption = document.createElement("option");
    allSpecOption.value = "all";
    allSpecOption.textContent = "All Specialties";
    doctorsSpecialtyFilterEl.appendChild(allSpecOption);

    DOCTORS.forEach((doc) => {
      const bookingOption = document.createElement("option");
      bookingOption.value = doc.id;
      bookingOption.textContent = `${doc.name} — ${doc.specialty} (${formatFee(doc.fee)})`;
      doctorSelectEl.appendChild(bookingOption);

      const filterOption = document.createElement("option");
      filterOption.value = doc.id;
      filterOption.textContent = doc.name;
      filterDoctorSelectEl.appendChild(filterOption);

      const specOption = document.createElement("option");
      specOption.value = doc.specialty;
      specOption.textContent = doc.specialty;
      doctorsSpecialtyFilterEl.appendChild(specOption);
    });

    doctorSelectEl.value = state.selectedDoctorId;
    filterDoctorSelectEl.value = state.appointmentDoctorFilter;
    doctorsSpecialtyFilterEl.value = state.doctorsSpecialtyFilter;
  }

  // SCREEN 1: Render Home
  function renderHomeScreen() {
    const now = new Date();
    const todayStr = formatDateString(now);

    let todayCount = 0;
    let upcomingCount = 0;

    state.appointments.forEach((appt) => {
      if (appt.date === todayStr) {
        todayCount += 1;
      }
      const dt = buildSlotDateTime(appt.date, appt.slot);
      if (dt && dt >= now) {
        upcomingCount += 1;
      }
    });

    homeSummaryTodayEl.textContent = String(todayCount);
    homeSummaryUpcomingEl.textContent = String(upcomingCount);

    homeNextSlotsGridEl.innerHTML = "";

    DOCTORS.forEach((doc) => {
      const nextSlot = findNextFreeSlotForDoctor(doc.id, now);
      const cardBtn = document.createElement("button");
      cardBtn.type = "button";
      cardBtn.className = "next-slot-card";

      const left = document.createElement("span");
      left.className = "next-slot-left";

      const avatar = document.createElement("span");
      avatar.className = "doctor-avatar";
      avatar.textContent = doc.department.slice(0, 2).toUpperCase();
      avatar.setAttribute("aria-hidden", "true");

      const info = document.createElement("span");
      info.className = "doctor-info";

      const deptEl = document.createElement("span");
      deptEl.className = "doctor-name";
      deptEl.textContent = doc.specialty;

      const subEl = document.createElement("span");
      subEl.className = "doctor-specialty";
      subEl.textContent = `${doc.department} · ${formatFee(doc.fee)} · Pay At the Clinic`;

      info.appendChild(deptEl);
      info.appendChild(subEl);
      left.appendChild(avatar);
      left.appendChild(info);

      const right = document.createElement("span");
      right.className = "next-slot-right";

      const kicker = document.createElement("span");
      kicker.className = "next-slot-kicker";
      kicker.textContent = "Next open slot";

      const timeEl = document.createElement("span");
      timeEl.className = "next-slot-time";
      timeEl.textContent = nextSlot ? nextSlot.label : "No open slots";

      const dateEl = document.createElement("span");
      dateEl.className = "next-slot-date";
      dateEl.textContent = nextSlot ? nextSlot.dayLabel : "Check timetable";

      right.appendChild(kicker);
      right.appendChild(timeEl);
      right.appendChild(dateEl);

      cardBtn.appendChild(left);
      cardBtn.appendChild(right);

      cardBtn.addEventListener("click", function () {
        state.reschedulingId = null;
        updateRescheduleBanner();
        hideConfirmationCard();
        hideFormFeedback();
        state.selectedDoctorId = doc.id;
        if (nextSlot) {
          state.selectedDate = nextSlot.date;
          state.selectedSlot = nextSlot.time24;
        } else {
          state.selectedDate = getTodayDateString();
          state.selectedSlot = "";
        }
        navigateToScreen("book");
        setTimeout(function () {
          patientNameInputEl.focus();
        }, 80);
      });

      homeNextSlotsGridEl.appendChild(cardBtn);
    });
  }

  // SCREEN 2: Render Book a Visit
  function renderDoctorPickerCards() {
    doctorGridEl.innerHTML = "";

    DOCTORS.forEach((doc) => {
      const isSelected = doc.id === state.selectedDoctorId;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = isSelected ? "doctor-card is-selected" : "doctor-card";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(isSelected));
      btn.dataset.doctorId = doc.id;

      const avatar = document.createElement("span");
      avatar.className = "doctor-avatar";
      avatar.textContent = doc.initials;
      avatar.setAttribute("aria-hidden", "true");

      const info = document.createElement("span");
      info.className = "doctor-info";

      const nameEl = document.createElement("span");
      nameEl.className = "doctor-name";
      nameEl.textContent = doc.name;

      const specEl = document.createElement("span");
      specEl.className = "doctor-specialty";
      specEl.textContent = `${doc.specialty} · ${formatFee(doc.fee)}`;

      info.appendChild(nameEl);
      info.appendChild(specEl);
      btn.appendChild(avatar);
      btn.appendChild(info);

      btn.addEventListener("click", function () {
        setSelectedDoctor(doc.id);
      });

      doctorGridEl.appendChild(btn);
    });
  }

  function syncScheduleAndSlotDropdown() {
    const now = new Date();
    const doctor = getDoctorById(state.selectedDoctorId) || DOCTORS[0];
    scheduleDoctorLabelEl.textContent = `${doctor.name} · ${doctor.specialty} (${formatFee(doctor.fee)})`;
    bookingFeeAmountEl.textContent = formatFee(doctor.fee);

    scheduleDateInputEl.value = state.selectedDate;
    appointmentDateInputEl.value = state.selectedDate;
    doctorSelectEl.value = state.selectedDoctorId;

    if (state.selectedSlot) {
      const currentSlotState = getSlotState(
        state.selectedDoctorId,
        state.selectedDate,
        state.selectedSlot,
        now,
        state.reschedulingId
      );
      if (!currentSlotState.clickable) {
        state.selectedSlot = "";
      }
    }

    const todayStr = formatDateString(now);
    let freeCount = 0;
    let passedCount = 0;

    slotGridEl.innerHTML = "";
    slotSelectEl.innerHTML = "";

    const placeholderOpt = document.createElement("option");
    placeholderOpt.value = "";
    placeholderOpt.textContent = "Choose a free time slot";
    slotSelectEl.appendChild(placeholderOpt);

    TIME_SLOTS.forEach((slot) => {
      const slotState = getSlotState(
        state.selectedDoctorId,
        state.selectedDate,
        slot.time24,
        now,
        state.reschedulingId
      );

      if (slotState.status === "free") {
        freeCount += 1;
      } else if (slotState.status === "passed") {
        passedCount += 1;
      }

      const slotBtn = document.createElement("button");
      slotBtn.type = "button";
      slotBtn.dataset.slot = slot.time24;

      let statusClass = "slot-unavailable";
      if (slotState.status === "free") {
        statusClass = "slot-free";
      } else if (slotState.status === "booked") {
        statusClass = "slot-booked";
      }

      const isSelected = slotState.clickable && state.selectedSlot === slot.time24;
      slotBtn.className = `slot-btn ${statusClass}${isSelected ? " is-selected" : ""}`;
      slotBtn.disabled = !slotState.clickable;
      slotBtn.setAttribute("aria-disabled", String(!slotState.clickable));

      const timeSpan = document.createElement("span");
      timeSpan.className = "slot-time";
      timeSpan.textContent = slot.label;

      const statusSpan = document.createElement("span");
      statusSpan.className = "slot-status";
      if (isSelected) {
        statusSpan.textContent = "Selected";
      } else if (slotState.status === "booked" && slotState.appointment) {
        statusSpan.textContent = `Booked · ${slotState.appointment.patientName}`;
      } else {
        statusSpan.textContent = slotState.label;
      }

      slotBtn.appendChild(timeSpan);
      slotBtn.appendChild(statusSpan);

      if (slotState.clickable) {
        slotBtn.addEventListener("click", function () {
          setSelectedSlot(slot.time24);
        });
      }

      slotGridEl.appendChild(slotBtn);

      const option = document.createElement("option");
      option.value = slot.time24;
      option.textContent = `${slot.label} — ${slotState.label}`;
      option.disabled = !slotState.clickable;
      slotSelectEl.appendChild(option);
    });

    slotSelectEl.value = state.selectedSlot;

    if (!parseLocalDate(state.selectedDate)) {
      scheduleNoticeEl.textContent = "Please choose a valid date to view slots.";
      scheduleNoticeEl.classList.remove("is-hidden");
    } else if (isSunday(state.selectedDate)) {
      scheduleNoticeEl.textContent =
        "The clinic is closed on Sundays. Please select a date from Monday to Saturday.";
      scheduleNoticeEl.classList.remove("is-hidden");
    } else if (state.selectedDate < todayStr) {
      scheduleNoticeEl.textContent =
        "This date is in the past. Select Today or an upcoming date to book an appointment.";
      scheduleNoticeEl.classList.remove("is-hidden");
    } else if (state.selectedDate === todayStr && freeCount === 0 && passedCount > 0) {
      scheduleNoticeEl.textContent =
        "All remaining slots for today have passed or are filled. Click Tomorrow or pick a future date.";
      scheduleNoticeEl.classList.remove("is-hidden");
    } else {
      scheduleNoticeEl.textContent = "";
      scheduleNoticeEl.classList.add("is-hidden");
    }
  }

  function renderBookScreen() {
    updateRescheduleBanner();
    renderDoctorPickerCards();
    syncScheduleAndSlotDropdown();
  }

  // SCREEN 3: Render Appointments
  function renderAppointmentsScreen() {
    const now = new Date();
    const todayStr = formatDateString(now);
    const query = state.appointmentSearchQuery.trim().toLowerCase();
    const normalizedQueryDigits = normalizePhone(query);

    const filtered = state.appointments
      .filter((appt) => {
        if (state.appointmentDoctorFilter !== "all" && appt.doctorId !== state.appointmentDoctorFilter) {
          return false;
        }
        if (state.appointmentFilter === "today") {
          if (appt.date !== todayStr) return false;
        } else if (state.appointmentFilter === "upcoming") {
          const dt = buildSlotDateTime(appt.date, appt.slot);
          if (!dt || dt < now) return false;
        }
        if (query) {
          const nameMatch = appt.patientName.toLowerCase().includes(query);
          const phoneMatch =
            appt.phone.includes(query) ||
            (normalizedQueryDigits && appt.phone.includes(normalizedQueryDigits));
          const codeMatch = appt.bookingCode.toLowerCase().includes(query);
          const reasonMatch = (appt.reason || "").toLowerCase().includes(query);
          if (!nameMatch && !phoneMatch && !codeMatch && !reasonMatch) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.slot.localeCompare(b.slot);
      });

    appointmentsCountLabelEl.textContent =
      filtered.length === 1 ? "1 appointment shown" : `${filtered.length} appointments shown`;

    appointmentsListEl.innerHTML = "";

    if (filtered.length === 0) {
      const emptyBox = document.createElement("div");
      emptyBox.className = "empty-state";

      const title = document.createElement("p");
      title.className = "empty-state-title";
      title.textContent = query
        ? "No matching appointments found"
        : "No appointments scheduled in this view";

      const copy = document.createElement("p");
      copy.className = "empty-state-copy";
      copy.textContent = query
        ? "Try clearing your search or switching to the All tab."
        : "Book a visit to see upcoming appointments here.";

      emptyBox.appendChild(title);
      emptyBox.appendChild(copy);
      appointmentsListEl.appendChild(emptyBox);
      return;
    }

    filtered.forEach((appt) => {
      const doc = getDoctorById(appt.doctorId);
      const slotInfo = SLOT_MAP.get(appt.slot);

      const item = document.createElement("article");
      item.className = "appointment-item";

      const main = document.createElement("div");
      main.className = "appointment-main";

      const titleRow = document.createElement("div");
      titleRow.className = "appointment-title-row";

      const codeEl = document.createElement("span");
      codeEl.className = "appointment-code";
      codeEl.textContent = appt.bookingCode;

      const patientEl = document.createElement("span");
      patientEl.className = "appointment-patient";
      patientEl.textContent = appt.patientName;

      const phoneEl = document.createElement("span");
      phoneEl.className = "appointment-phone";
      phoneEl.textContent = `· ${formatPhoneDisplay(appt.phone)}`;

      titleRow.appendChild(codeEl);
      titleRow.appendChild(patientEl);
      titleRow.appendChild(phoneEl);

      const metaEl = document.createElement("div");
      metaEl.className = "appointment-meta";
      const doctorDisplay = doc ? `${doc.name} (${doc.specialty})` : appt.doctorId;
      const timeDisplay = slotInfo ? slotInfo.label : appt.slot;
      metaEl.textContent = `${formatReadableDate(appt.date)} · ${timeDisplay} · ${doctorDisplay}`;

      const feeEl = document.createElement("div");
      feeEl.className = "appointment-fee";
      const feeAmount = typeof appt.fee === "number" ? appt.fee : getDoctorFee(appt.doctorId);
      feeEl.textContent = `Fee: ${formatFee(feeAmount)} · Pay At the Clinic`;

      main.appendChild(titleRow);
      main.appendChild(metaEl);
      if (appt.reason) {
        const reasonEl = document.createElement("div");
        reasonEl.className = "appointment-reason";
        reasonEl.textContent = `Reason: ${appt.reason}`;
        main.appendChild(reasonEl);
      }
      main.appendChild(feeEl);

      const actions = document.createElement("div");
      actions.className = "appointment-actions";

      if (state.pendingCancelId === appt.id) {
        const confirmBtn = document.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.className = "btn btn-coral-solid btn-sm";
        confirmBtn.textContent = "Confirm Cancel";
        confirmBtn.addEventListener("click", function () {
          cancelAppointment(appt.id);
        });

        const keepBtn = document.createElement("button");
        keepBtn.type = "button";
        keepBtn.className = "btn btn-outline btn-sm";
        keepBtn.textContent = "Keep";
        keepBtn.addEventListener("click", function () {
          state.pendingCancelId = null;
          renderAppointmentsScreen();
        });

        actions.appendChild(confirmBtn);
        actions.appendChild(keepBtn);
      } else {
        const rescheduleBtn = document.createElement("button");
        rescheduleBtn.type = "button";
        rescheduleBtn.className = "btn btn-outline btn-sm";
        rescheduleBtn.textContent = "Reschedule";
        rescheduleBtn.addEventListener("click", function () {
          startReschedule(appt.id);
        });

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "btn btn-coral-outline btn-sm";
        cancelBtn.textContent = "Cancel";
        cancelBtn.addEventListener("click", function () {
          state.pendingCancelId = appt.id;
          renderAppointmentsScreen();
        });

        actions.appendChild(rescheduleBtn);
        actions.appendChild(cancelBtn);
      }

      item.appendChild(main);
      item.appendChild(actions);
      appointmentsListEl.appendChild(item);
    });
  }

  // SCREEN 4: Render Doctors
  function renderDoctorsScreen() {
    const now = new Date();
    const selectedSpec = state.doctorsSpecialtyFilter;
    const filteredDoctors =
      selectedSpec === "all"
        ? DOCTORS
        : DOCTORS.filter((doc) => doc.specialty === selectedSpec);

    doctorsCountLabelEl.textContent =
      selectedSpec === "all"
        ? `Showing all ${filteredDoctors.length} specialists. Select any doctor to view open times and schedule an appointment.`
        : `Showing ${filteredDoctors.length} ${selectedSpec} specialist${filteredDoctors.length === 1 ? "" : "s"}.`;

    doctorsProfileGridEl.innerHTML = "";

    filteredDoctors.forEach((doc) => {
      const nextSlot = findNextFreeSlotForDoctor(doc.id, now);
      const card = document.createElement("article");
      card.className = "doctor-profile-card";

      const topBlock = document.createElement("div");

      const topRow = document.createElement("div");
      topRow.className = "doctor-profile-top";

      const avatar = document.createElement("span");
      avatar.className = "doctor-profile-avatar";
      avatar.textContent = doc.initials;
      avatar.setAttribute("aria-hidden", "true");

      const headings = document.createElement("div");

      const nameEl = document.createElement("h2");
      nameEl.className = "doctor-profile-name";
      nameEl.textContent = doc.name;

      const specEl = document.createElement("p");
      specEl.className = "doctor-profile-specialty";
      specEl.textContent = `${doc.specialty} · ${formatFee(doc.fee)}`;

      headings.appendChild(nameEl);
      headings.appendChild(specEl);
      topRow.appendChild(avatar);
      topRow.appendChild(headings);

      const bioEl = document.createElement("p");
      bioEl.className = "doctor-profile-bio";
      bioEl.textContent = doc.bio;
      bioEl.style.marginTop = "14px";

      const metaEl = document.createElement("p");
      metaEl.className = "doctor-profile-meta";
      metaEl.textContent = `${doc.credentials} · Mon–Sat, 9:00 AM – 5:00 PM · Pay At the Clinic`;
      metaEl.style.margin = "10px 0 0 0";

      topBlock.appendChild(topRow);
      topBlock.appendChild(bioEl);
      topBlock.appendChild(metaEl);

      const footer = document.createElement("div");
      footer.className = "doctor-profile-footer";

      const nextSummary = document.createElement("span");
      nextSummary.className = "doctor-next-summary";
      nextSummary.textContent = nextSlot
        ? `Next free: ${nextSlot.dayLabel} · ${nextSlot.label}`
        : "No upcoming free slots";

      const bookBtn = document.createElement("button");
      bookBtn.type = "button";
      bookBtn.className = "btn btn-primary btn-sm";
      bookBtn.textContent = "Book a visit";
      bookBtn.addEventListener("click", function () {
        state.reschedulingId = null;
        updateRescheduleBanner();
        hideConfirmationCard();
        hideFormFeedback();
        state.selectedDoctorId = doc.id;
        if (nextSlot) {
          state.selectedDate = nextSlot.date;
          state.selectedSlot = nextSlot.time24;
        } else {
          state.selectedDate = getTodayDateString();
          state.selectedSlot = "";
        }
        navigateToScreen("book");
      });

      footer.appendChild(nextSummary);
      footer.appendChild(bookBtn);

      card.appendChild(topBlock);
      card.appendChild(footer);
      doctorsProfileGridEl.appendChild(card);
    });
  }

  // SCREEN 5: Render Clinic Timetable
  function renderTimetableScreen() {
    const now = new Date();
    const todayStr = formatDateString(now);
    const dateStr = state.timetableDate;

    timetableDateInputEl.value = dateStr;
    timetableDateLabelEl.textContent = parseLocalDate(dateStr)
      ? `Showing all doctors for ${formatReadableDate(dateStr)}`
      : "Choose a valid date to inspect the clinic timetable.";

    if (!parseLocalDate(dateStr)) {
      timetableNoticeEl.textContent = "Please select a valid date.";
      timetableNoticeEl.classList.remove("is-hidden");
    } else if (isSunday(dateStr)) {
      timetableNoticeEl.textContent =
        "The clinic is closed on Sundays. Choose Monday to Saturday to view bookable slots.";
      timetableNoticeEl.classList.remove("is-hidden");
    } else if (dateStr < todayStr) {
      timetableNoticeEl.textContent =
        "Viewing a past date. Slots are locked against new bookings.";
      timetableNoticeEl.classList.remove("is-hidden");
    } else {
      timetableNoticeEl.textContent = "";
      timetableNoticeEl.classList.add("is-hidden");
    }

    // Header row
    timetableHeadEl.innerHTML = "";
    const headRow = document.createElement("tr");
    const timeTh = document.createElement("th");
    timeTh.scope = "col";
    timeTh.textContent = "Time";
    headRow.appendChild(timeTh);

    DOCTORS.forEach((doc) => {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = doc.name;

      const sub = document.createElement("span");
      sub.className = "timetable-doc-sub";
      sub.textContent = doc.specialty;
      th.appendChild(sub);
      headRow.appendChild(th);
    });
    timetableHeadEl.appendChild(headRow);

    // Body rows
    timetableBodyEl.innerHTML = "";

    TIME_SLOTS.forEach((slot) => {
      const row = document.createElement("tr");

      const timeTd = document.createElement("td");
      timeTd.className = "timetable-time-cell";
      timeTd.textContent = slot.label;
      row.appendChild(timeTd);

      DOCTORS.forEach((doc) => {
        const td = document.createElement("td");
        const slotState = getSlotState(doc.id, dateStr, slot.time24, now, null);

        if (slotState.status === "free") {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "timetable-free-btn";
          btn.textContent = "Free";
          btn.addEventListener("click", function () {
            state.reschedulingId = null;
            updateRescheduleBanner();
            hideConfirmationCard();
            hideFormFeedback();
            state.selectedDoctorId = doc.id;
            state.selectedDate = dateStr;
            state.selectedSlot = slot.time24;
            navigateToScreen("book");
            setTimeout(function () {
              patientNameInputEl.focus();
            }, 80);
          });
          td.appendChild(btn);
        } else if (slotState.status === "booked" && slotState.appointment) {
          td.className = "timetable-cell-booked";
          td.textContent = "Booked";
          const sub = document.createElement("span");
          sub.className = "timetable-cell-booked-sub";
          sub.textContent = slotState.appointment.patientName;
          td.appendChild(sub);
        } else {
          td.className = "timetable-cell-unavailable";
          td.textContent = slotState.label;
        }

        row.appendChild(td);
      });

      timetableBodyEl.appendChild(row);
    });
  }

  function renderCurrentScreen() {
    if (state.currentScreen === "home") {
      renderHomeScreen();
    } else if (state.currentScreen === "book") {
      renderBookScreen();
    } else if (state.currentScreen === "appointments") {
      renderAppointmentsScreen();
    } else if (state.currentScreen === "doctors") {
      renderDoctorsScreen();
    } else if (state.currentScreen === "timetable") {
      renderTimetableScreen();
    }
  }

  function setSelectedDoctor(doctorId) {
    if (!getDoctorById(doctorId)) return;
    state.selectedDoctorId = doctorId;
    renderDoctorPickerCards();
    syncScheduleAndSlotDropdown();
  }

  function setSelectedDate(dateStr) {
    state.selectedDate = dateStr;
    syncScheduleAndSlotDropdown();
  }

  function setSelectedSlot(slotTime) {
    state.selectedSlot = slotTime;
    syncScheduleAndSlotDropdown();
    if (formFeedbackEl.classList.contains("is-error")) {
      hideFormFeedback();
    }
  }

  // Validation — preserves every booking rule
  function validateBooking(payload) {
    const now = new Date();
    const todayStr = formatDateString(now);

    const trimmedName = payload.patientName.trim();
    if (!trimmedName) {
      return {
        ok: false,
        element: patientNameInputEl,
        message: "Patient name is required. Please enter the patient's full name."
      };
    }

    const rawPhone = payload.rawPhone.trim();
    if (!rawPhone) {
      return {
        ok: false,
        element: patientPhoneInputEl,
        message: "Phone number is required. Please enter a 10-digit mobile number."
      };
    }

    const normalizedPhone = normalizePhone(rawPhone);
    if (!/^\d{10}$/.test(normalizedPhone)) {
      return {
        ok: false,
        element: patientPhoneInputEl,
        message: "Phone number must be exactly 10 digits (a leading +91 prefix is ignored)."
      };
    }

    const doctor = getDoctorById(payload.doctorId);
    if (!doctor) {
      return {
        ok: false,
        element: doctorSelectEl,
        message: "Please select a doctor for the appointment."
      };
    }

    const dateStr = payload.date;
    const parsedDate = parseLocalDate(dateStr);
    if (!parsedDate) {
      return {
        ok: false,
        element: appointmentDateInputEl,
        message: "Please select a valid appointment date."
      };
    }

    if (dateStr < todayStr) {
      return {
        ok: false,
        element: appointmentDateInputEl,
        message: "Appointments cannot be booked in the past. Please choose today or a future date."
      };
    }

    if (isSunday(dateStr)) {
      return {
        ok: false,
        element: appointmentDateInputEl,
        message: "Appointments cannot be booked on Sundays because the clinic is closed."
      };
    }

    const slotTime = payload.slot;
    const slotInfo = SLOT_MAP.get(slotTime);
    if (!slotInfo) {
      return {
        ok: false,
        element: slotSelectEl,
        message: "Please select a free 30-minute time slot."
      };
    }

    if (slotInfo.isLunch) {
      return {
        ok: false,
        element: slotSelectEl,
        message: "1:00 PM and 1:30 PM are lunch break slots and cannot be booked."
      };
    }

    const slotDateTime = buildSlotDateTime(dateStr, slotTime);
    if (!slotDateTime || slotDateTime <= now) {
      return {
        ok: false,
        element: slotSelectEl,
        message: "This time slot has already passed. Please choose an upcoming time slot."
      };
    }

    const doctorConflict = getAppointmentForDoctorSlot(
      doctor.id,
      dateStr,
      slotTime,
      state.reschedulingId
    );
    if (doctorConflict) {
      return {
        ok: false,
        element: slotSelectEl,
        message: `${doctor.name} is already booked at ${slotInfo.label} on ${formatReadableDate(dateStr)}. Please pick another free slot.`
      };
    }

    const patientConflict = state.appointments.find(
      (appt) =>
        appt.id !== state.reschedulingId &&
        appt.phone === normalizedPhone &&
        appt.date === dateStr &&
        appt.slot === slotTime
    );
    if (patientConflict) {
      const otherDoc = getDoctorById(patientConflict.doctorId);
      const otherDocName = otherDoc ? otherDoc.name : "another doctor";
      return {
        ok: false,
        element: patientPhoneInputEl,
        message: `Patient ${formatPhoneDisplay(normalizedPhone)} already has an appointment at ${slotInfo.label} on ${formatReadableDate(dateStr)} with ${otherDocName}.`
      };
    }

    return {
      ok: true,
      data: {
        patientName: trimmedName,
        phone: normalizedPhone,
        doctorId: doctor.id,
        fee: doctor.fee,
        reason: String(payload.reason || "").trim(),
        date: dateStr,
        slot: slotTime
      }
    };
  }

  function cancelAppointment(appointmentId) {
    state.appointments = state.appointments.filter((appt) => appt.id !== appointmentId);
    state.pendingCancelId = null;
    if (state.reschedulingId === appointmentId) {
      state.reschedulingId = null;
    }
    saveAppointments(state.appointments);
    renderCurrentScreen();
  }

  // Event Listeners
  mobileMenuBtnEl.addEventListener("click", function () {
    const isOpen = primaryNavEl.classList.toggle("is-open");
    mobileMenuBtnEl.setAttribute("aria-expanded", String(isOpen));
  });

  window.addEventListener("hashchange", function () {
    applyActiveScreen(resolveScreenFromHash(), true);
  });

  doctorSelectEl.addEventListener("change", function (event) {
    setSelectedDoctor(event.target.value);
  });

  scheduleDateInputEl.addEventListener("change", function (event) {
    setSelectedDate(event.target.value);
  });

  appointmentDateInputEl.addEventListener("change", function (event) {
    setSelectedDate(event.target.value);
  });

  btnTodayEl.addEventListener("click", function () {
    setSelectedDate(getTodayDateString());
  });

  btnTomorrowEl.addEventListener("click", function () {
    setSelectedDate(addDaysToDateString(getTodayDateString(), 1));
  });

  slotSelectEl.addEventListener("change", function (event) {
    setSelectedSlot(event.target.value);
  });

  cancelRescheduleBtnEl.addEventListener("click", function () {
    cancelRescheduleMode();
  });

  clearFormBtnEl.addEventListener("click", function () {
    patientNameInputEl.value = "";
    patientPhoneInputEl.value = "";
    visitReasonInputEl.value = "";
    state.selectedSlot = "";
    hideFormFeedback();
    syncScheduleAndSlotDropdown();
    patientNameInputEl.focus();
  });

  bookingFormEl.addEventListener("submit", function (event) {
    event.preventDefault();

    const validation = validateBooking({
      patientName: patientNameInputEl.value,
      rawPhone: patientPhoneInputEl.value,
      doctorId: doctorSelectEl.value,
      date: appointmentDateInputEl.value,
      slot: slotSelectEl.value,
      reason: visitReasonInputEl.value
    });

    if (!validation.ok) {
      showFormFeedback("error", validation.message, validation.element);
      return;
    }

    const clean = validation.data;
    let savedAppointment = null;
    const wasReschedule = Boolean(state.reschedulingId);

    if (wasReschedule) {
      const idx = state.appointments.findIndex((a) => a.id === state.reschedulingId);
      if (idx !== -1) {
        const existing = state.appointments[idx];
        savedAppointment = {
          id: existing.id,
          bookingCode: existing.bookingCode || generateBookingCode(state.appointments),
          patientName: clean.patientName,
          phone: clean.phone,
          doctorId: clean.doctorId,
          fee: clean.fee,
          reason: clean.reason,
          date: clean.date,
          slot: clean.slot,
          createdAt: existing.createdAt,
          updatedAt: new Date().toISOString()
        };
        state.appointments[idx] = savedAppointment;
      }
      state.reschedulingId = null;
    }

    if (!savedAppointment) {
      savedAppointment = {
        id: `${clean.date}_${clean.slot}_${clean.doctorId}_${Date.now()}`,
        bookingCode: generateBookingCode(state.appointments),
        patientName: clean.patientName,
        phone: clean.phone,
        doctorId: clean.doctorId,
        fee: clean.fee,
        reason: clean.reason,
        date: clean.date,
        slot: clean.slot,
        createdAt: new Date().toISOString()
      };
      state.appointments.push(savedAppointment);
    }

    saveAppointments(state.appointments);

    const bookedDoctor = getDoctorById(savedAppointment.doctorId);
    const bookedSlot = SLOT_MAP.get(savedAppointment.slot);

    patientNameInputEl.value = "";
    patientPhoneInputEl.value = "";
    visitReasonInputEl.value = "";
    state.selectedSlot = "";
    state.pendingCancelId = null;

    renderBookScreen();
    showConfirmationCard(savedAppointment);

    showFormFeedback(
      "success",
      `${wasReschedule ? "Rescheduled" : "Confirmed"} ${savedAppointment.bookingCode} for ${savedAppointment.patientName} with ${bookedDoctor ? bookedDoctor.name : "Doctor"} on ${formatReadableDate(savedAppointment.date)} at ${bookedSlot ? bookedSlot.label : savedAppointment.slot}.`,
      null
    );
  });

  copyReceiptBtnEl.addEventListener("click", copyReceiptToClipboard);
  downloadReceiptBtnEl.addEventListener("click", downloadReceiptFile);

  confirmNewBookingBtnEl.addEventListener("click", function () {
    hideConfirmationCard();
    hideFormFeedback();
    patientNameInputEl.focus();
  });

  appointmentSearchEl.addEventListener("input", function (event) {
    state.appointmentSearchQuery = event.target.value;
    renderAppointmentsScreen();
  });

  filterTabsEl.querySelectorAll(".filter-tab").forEach(function (tabBtn) {
    tabBtn.addEventListener("click", function () {
      const filterValue = tabBtn.dataset.filter || "upcoming";
      state.appointmentFilter = filterValue;

      filterTabsEl.querySelectorAll(".filter-tab").forEach(function (btn) {
        const active = btn === tabBtn;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
      });

      renderAppointmentsScreen();
    });
  });

  filterDoctorSelectEl.addEventListener("change", function (event) {
    state.appointmentDoctorFilter = event.target.value;
    renderAppointmentsScreen();
  });

  doctorsSpecialtyFilterEl.addEventListener("change", function (event) {
    state.doctorsSpecialtyFilter = event.target.value;
    renderDoctorsScreen();
  });

  timetableDateInputEl.addEventListener("change", function (event) {
    state.timetableDate = event.target.value;
    renderTimetableScreen();
  });

  timetableBtnTodayEl.addEventListener("click", function () {
    state.timetableDate = getTodayDateString();
    renderTimetableScreen();
  });

  timetableBtnTomorrowEl.addEventListener("click", function () {
    state.timetableDate = addDaysToDateString(getTodayDateString(), 1);
    renderTimetableScreen();
  });

  function loadSavedTheme() {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
    } catch (_err) {
      return "light";
    }
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    themeIconSunEl.classList.toggle("is-hidden", !isDark);
    themeIconMoonEl.classList.toggle("is-hidden", isDark);
    themeToggleLabelEl.textContent = isDark ? "Light" : "Dark";
    themeToggleBtnEl.setAttribute("aria-pressed", String(isDark));
    themeToggleBtnEl.setAttribute(
      "aria-label",
      isDark ? "Switch to light mode" : "Switch to dark mode"
    );
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
    } catch (_err) {
      // Ignore storage errors
    }
  }

  themeToggleBtnEl.addEventListener("click", function () {
    const currentlyDark = document.documentElement.classList.contains("dark");
    applyTheme(currentlyDark ? "light" : "dark");
  });

  // Initialize
  applyTheme(loadSavedTheme());
  populateDoctorDropdowns();
  applyActiveScreen(resolveScreenFromHash(), false);
})();
