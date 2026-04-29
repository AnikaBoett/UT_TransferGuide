let data = {};
let selectedSchool = "";
let selectedCourses = [];

// TO ADD IDS TO CREATED DIVS: div.id = "myUniqueId";

//Load Data - Fetch Equivalencies
fetch("data/grouped_equivalencies.json")
  .then(res => res.json())
  .then(json => {
    data = json;
    console.log("Data loaded");
  })
  .catch(err => console.error("Error loading JSON:", err));

//
// SCHOOL SEARCH
//
const schoolSearch = document.getElementById("schoolSearch");
const schoolResults = document.getElementById("schoolResults");
const schoolSearchButton = document.getElementById("schoolSearchButton");

function runSchoolSearch() {
  const query = schoolSearch.value.toLowerCase().trim();
  schoolResults.innerHTML = "";

  if (!query) return;

  Object.keys(data).forEach(school => {
    if (school.toLowerCase().includes(query)) {
      const div = document.createElement("div");
      div.id = "relativePositionSearch";
      div.className = "schoolSearchResults";
      div.textContent = school;
      div.style.cursor = "pointer";

      div.onclick = () => selectSchool(school);

      schoolResults.appendChild(div);
    }
  });
}

schoolSearch.addEventListener("input", runSchoolSearch);
schoolSearch.addEventListener("click", runSchoolSearch);

function selectSchool(school) {
  selectedSchool = school;
  schoolResults.innerHTML = `<b>Selected:</b> ${school}`;

  // Show Steps 2 and 3
  // document.getElementById("fileUploadSlot").style.display = "block";
  // document.getElementById("courseSection").style.display = "block";

  // Reset course input and selected courses
  document.getElementById("courseSearch").value = "";
  selectedCourses = [];

  renderSelectedCourses();
  renderCourseResults();
}

//
// COURSE SEARCH
//
const courseSearch = document.getElementById("courseSearch");
const courseResults = document.getElementById("courseResults");

// Render when typing or clicking into the box
courseSearch.addEventListener("input", renderCourseResults);
courseSearch.addEventListener("click", renderCourseResults);

function renderCourseResults() {
  courseResults.innerHTML = "";

  if (!selectedSchool) return;

  const query = courseSearch.value.toLowerCase().trim();
  const courses = [...(data[selectedSchool] || [])];

  // Sort alphabetically by source prefix + number
  courses.sort((a, b) => {
    const aName = `${a.source.prefix} ${a.source.number}`.toLowerCase();
    const bName = `${b.source.prefix} ${b.source.number}`.toLowerCase();
    return aName.localeCompare(bName);
  });

  const filteredCourses = courses.filter(entry => {
    const courseString = `${entry.source.prefix} ${entry.source.number}`.toLowerCase();
    const titleString = (entry.source.title || "").toLowerCase();

    if (!query) return true;

    return courseString.includes(query) || titleString.includes(query);
  });

  if (filteredCourses.length === 0) {
    courseResults.innerHTML = `<div class="result-empty">No matching courses found.</div>`;
    return;
  }

  filteredCourses.forEach(entry => {
    const source = entry.source;
    const target = entry.target;

    const isSelected = isCourseSelected(entry);

    const div = document.createElement("div");
    div.className = "result";

    div.innerHTML = `
      <label class="result-row">
        <input type="checkbox" ${isSelected ? "checked" : ""}>
        <div class="result-text">
          <b>${source.prefix} ${source.number}</b> - ${source.title}
          <br>
          → ${target.prefix} ${target.number} (${target.title})
        </div>
      </label>
    `;

    // Toggle selection when clicked
    div.onclick = () => toggleCourse(entry);

    courseResults.appendChild(div);
  });
}

function toggleCourse(entry) {
  const index = selectedCourses.findIndex(c =>
    c.source.prefix === entry.source.prefix &&
    c.source.number === entry.source.number &&
    c.target.prefix === entry.target.prefix &&
    c.target.number === entry.target.number
  );

  if (index !== -1) {
    selectedCourses.splice(index, 1);
  } else {
    selectedCourses.push(entry);
  }

  renderSelectedCourses();
  renderCourseResults(); // 🔥 important: updates checkbox state
}

//
// ADD COURSES
//
function addCourse(entry) {
  const exists = selectedCourses.some(c =>
    c.source.prefix === entry.source.prefix &&
    c.source.number === entry.source.number &&
    c.target.prefix === entry.target.prefix &&
    c.target.number === entry.target.number
  );

  if (exists) return;

  selectedCourses.push(entry);
  renderSelectedCourses();
}

//
// RENDER SELECTED COURSES
//
function renderSelectedCourses() {
  const container = document.getElementById("selectedCourses");
  const nextBtn = document.getElementById("nextBtn");

  container.innerHTML = "";

  if (selectedCourses.length === 0) {
    container.innerHTML = "<i>No courses selected</i>";
    nextBtn.style.display = "none";
    return;
  }

  nextBtn.style.display = "block";

  selectedCourses.forEach((entry, index) => {
    const div = document.createElement("div");
    div.className = "selected-course";

    div.innerHTML = `
      <div> <b id=entryCourse>${entry.source.prefix} ${entry.source.number}</b> </div>
      → <div> ${entry.target.prefix} ${entry.target.number} </div>
      <div> <button id= "removebutton" onclick="removeCourse(${index})">X</button> </div>
      <hr>
    `;

    container.appendChild(div);
  });
}

function isCourseSelected(entry) {
  return selectedCourses.some(c =>
    c.source.prefix === entry.source.prefix &&
    c.source.number === entry.source.number &&
    c.target.prefix === entry.target.prefix &&
    c.target.number === entry.target.number
  );
}

//
// REMOVE COURSES
//
function removeCourse(index) {
  selectedCourses.splice(index, 1);
  renderSelectedCourses();
}

document.getElementById("nextBtn").addEventListener("click", () => {
  localStorage.setItem("selectedCourses", JSON.stringify(selectedCourses));
  window.location.href = "majors.html";
});

//
// FILE UPLOAD
//
async function uploadFile() {
  console.log("Upload clicked");

  if (!selectedSchool) {
    alert("Please select a school first.");
    return;
  }

  const fileInput = document.getElementById("fileUpload");
  const file = fileInput.files[0];

  if (!file) {
    alert("Please select a file first.");
    return;
  }

  const formData = new FormData();
  formData.append("file", file);

  try {
    const res = await fetch("http://localhost:3000/upload", {
      method: "POST",
      body: formData
    });

    const uploadedData = await res.json();
    console.log("Response:", uploadedData);

    if (!uploadedData.courses || !Array.isArray(uploadedData.courses)) {
      console.error("Unexpected upload response:", uploadedData);
      alert("Could not read courses from uploaded file.");
      return;
    }

    const schoolCourses = data[selectedSchool] || [];

    uploadedData.courses.forEach(c => {
      const match = schoolCourses.find(entry =>
        entry.source.prefix.toUpperCase() === c.prefix.toUpperCase() &&
        entry.source.number === c.number
      );

      if (match) {
        addCourse(match);
      }
    });

    renderSelectedCourses();

  } catch (err) {
    console.error("Upload failed:", err);
  }
}

// Optional: show placeholder message immediately on page load
renderSelectedCourses();