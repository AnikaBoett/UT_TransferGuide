let majors = [];
let geneds = {};
let selectedCourses = JSON.parse(localStorage.getItem("selectedCourses") || "[]");

// Take user back to first page
document.getElementById("backButton").addEventListener("click", () => {
  window.location.href = "index.html";
});

// Load Majors and Gen Eds
Promise.all([
  fetch("data/majors.json").then(res => res.json()),
  fetch("data/gen_ed_categories.json").then(res => res.json())
])
  .then(([majorsData, genedsData]) => {
    majors = majorsData;
    geneds = genedsData;

    console.log("Majors loaded");
    console.log("Gen ed categories loaded");

    // Set default major on page load
    const defaultMajor = majors.find(
      m => m.major.toLowerCase() === "computer science"
    );

    if (defaultMajor) {
      document.getElementById("majorSearch").value = defaultMajor.major;
      selectMajor(defaultMajor);
    }
  })
  .catch(err => {
    console.error("Error loading data:", err);
  });

// ----------------------------
// MAJOR SEARCH
// ----------------------------
document.getElementById("majorSearch").addEventListener("input", function () {
  const query = this.value.toLowerCase().trim();
  const results = document.getElementById("majorResults");

  results.innerHTML = "";

  if (!query) return;

  majors.forEach(major => {
    if (major.major.toLowerCase().includes(query)) {
      const div = document.createElement("div");
      div.className = "major-result";
      div.textContent = major.major;
      div.style.cursor = "pointer";

      div.onclick = () => {
        document.getElementById("majorSearch").value = major.major;
        results.innerHTML = "";
        selectMajor(major);
      };

      results.appendChild(div);
    }
  });
});

// ----------------------------
// HELPERS
// ----------------------------
function normalizeCategoryName(name) {
  return name.trim().toLowerCase();
}

function findGenEdCategory(categoryName) {
  const target = normalizeCategoryName(categoryName);

  for (const key in geneds) {
    const category = geneds[key];

    if (
      normalizeCategoryName(category.name) === target ||
      normalizeCategoryName(category.label) === target
    ) {
      return category;
    }
  }

  return null;
}

function getStudentCourseSet() {
  return new Set(
    selectedCourses.map(c => `${c.target.prefix} ${c.target.number}`)
  );
}

function statusIcon(isComplete) {
  return `<span class="status ${isComplete ? "complete" : "incomplete"}"></span>`;
}

function renderCoreHeader() {
  return `
    <div class="core-row core-header">
      <span>Status</span>
      <span>Course Title</span>
      <span>Course Code</span>
      <span>Credits</span>
    </div>
  `;
}

function renderCoreCourse(course) {
  const code = course.code || course.name || "";
  const title = course.title || "";
  const hours = course.hours || "";
  const isComplete = getStudentCourseSet().has(code);

  return `
    <div class="core-row ${isComplete ? "completed" : "missing"}">
      <span>${statusIcon(isComplete)}</span>
      <span>${title}</span>
      <span>${code}</span>
      <span>${hours}</span>
    </div>
  `;
}

function renderGenEdRow(req, matchedCourse) {
  const isComplete = !!matchedCourse;

  return `
    <div class="gened-block">
      <div class="core-row ${isComplete ? "completed" : "missing"}">
        <span>${statusIcon(isComplete)}</span>
        <span>${req.name}</span>
        <span>${req.code || ""}</span>
        <span>${req.hours || ""}</span>
      </div>

      ${
        isComplete
          ? `
            <div class="satisfied-row">
              <span></span>
              <span>- Satisfied by ${matchedCourse.title || ""}</span>
              <span>${matchedCourse.code || ""}</span>
              <span>${matchedCourse.hours || ""}</span>
            </div>
          `
          : ""
      }
    </div>
  `;
}

function getMatchedGenEdCourses(category, studentSet) {
  if (category.completion === "all") {
    const completedCourses = category.courses.filter(course =>
      studentSet.has(course.code)
    );

    return {
      isComplete: completedCourses.length === category.courses.length,
      requiredCourses: category.courses,
      completedCourses
    };
  }

  const matchedCourse = category.courses.find(course =>
    studentSet.has(course.code)
  );

  return {
    isComplete: !!matchedCourse,
    requiredCourses: category.courses,
    completedCourses: matchedCourse ? [matchedCourse] : []
  };
}

// ----------------------------
// SELECT MAJOR + CALCULATE PROGRESS
// ----------------------------
function selectMajor(major) {
  const progressDiv = document.getElementById("progress");
  const studentSet = getStudentCourseSet();

  let genEdItems = [];
  let coreSections = [];

  let genEdTotal = 0;
  let genEdCompleted = 0;

  let coreTotal = 0;
  let coreCompleted = 0;

  major.sections.forEach(section => {
    let coreItems = [];

    section.requirements.forEach(req => {
      // ----------------------------
      // CATEGORY
      // Gen Ed only if it matches gen_ed_categories.json.
      // Otherwise, treat it as Core.
      // ----------------------------
      if (req.type === "category") {
        const matchedCategory = findGenEdCategory(req.name);

        if (matchedCategory) {
          genEdTotal++;

          const matchedCourse = matchedCategory.courses.find(course =>
            studentSet.has(course.code)
          );

          if (matchedCourse) {
            genEdCompleted++;
          }

          genEdItems.push(renderGenEdRow(req, matchedCourse));

          return;
        }

        // Non-gen-ed category gets treated as a core requirement
        const course = {
          code: req.code || req.name || "Unnamed requirement",
          title: req.title || "",
          hours: req.hours || ""
        };

        const isComplete = studentSet.has(course.code);

        coreTotal++;
        if (isComplete) coreCompleted++;

        coreItems.push(renderCoreCourse(course));

        return;
      }
      if (req.type === "track") {
        const trackRows = req.tracks.map(track => {
          let trackItems = [];

          track.requirements.forEach(trackReq => {
            if (trackReq.type === "course") {
              trackItems.push(renderCoreCourse(trackReq));
            }

            if (trackReq.type === "group") {
              trackReq.options.forEach(option => {
                if (option.type === "course") {
                  trackItems.push(renderCoreCourse(option));
                }
              });
            }
          });

          return `
            <div class="track-group">
              <div class="choose-description">${track.name}</div>
              ${trackItems.join("")}
            </div>
          `;
        }).join("");

        coreItems.push(`
          <div class="core-choose-group">
            <div class="choose-description">
              ${req.label ? req.label + " - " : ""}${req.description || ""}
            </div>
            ${renderCoreHeader()}
            ${trackRows}
          </div>
        `);

        return;
      }

      // ----------------------------
      // SIMPLE COURSE = CORE
      // ----------------------------
      if (req.type === "course") {
        const isComplete = studentSet.has(req.code);

        coreTotal++;
        if (isComplete) coreCompleted++;

        coreItems.push(renderCoreCourse(req));

        return;
      }

      // ----------------------------
      // GROUP = CORE
      // ----------------------------
      if (req.type === "group") {
        coreTotal++;

        const optionRows = req.options.map(option => {
          if (option.type === "series") {
            const seriesComplete = option.courses.every(course =>
              studentSet.has(course.code)
            );

            if (seriesComplete) coreCompleted++;

            const mainCourse = option.courses[0];
            const labCourse = option.courses[1];

            return `
              <div class="series-row ${seriesComplete ? "completed" : "missing"}">
                <span>${statusIcon(seriesComplete)}</span>

                <div class="series-course-stack">
                  <div>${mainCourse.title}</div>
                  <div class="lab-course">&amp; ${labCourse.title}</div>
                </div>

                <div class="series-code-stack">
                  <div>${mainCourse.code}</div>
                  <div class="lab-course">&amp; ${labCourse.code}</div>
                </div>

                <div class="series-hours-stack">
                  <div>${mainCourse.hours}</div>
                  <div class="lab-course">${labCourse.hours}</div>
                </div>
              </div>
            `;
          }

          if (option.type === "course") {
            return renderCoreCourse(option);
          }

          return "";
        }).join("");

        coreItems.push(`
          <div class="core-choose-group">
            ${optionRows}
          </div>
        `);

        return;
      }

      // ----------------------------
      // CHOOSE = CORE
      // Example: choose 6 out of 20 options
      // ----------------------------
    if (req.type === "choose") {
      const completedOptions = req.options.filter(option =>
        studentSet.has(option.code || option.name)
      );

      const isComplete = completedOptions.length >= req.minRequired;

      coreTotal++;
      if (isComplete) coreCompleted++;

      const optionRows = req.options.map(option => {
        const course = {
          code: option.code || option.name || "",
          title: option.title || "",
          hours: option.hours || ""
        };

        return renderCoreCourse(course);
      }).join("");

      coreItems.push(`
        <div class="core-choose-group">
          <div class="choose-description">
            ${req.label ? req.label + " - " : ""}${req.description || `Take ${req.minRequired} of the following courses:`}
          </div>
          ${optionRows}
        </div>
      `);

      return;
    }
    });

    if (coreItems.length > 0) {
      coreSections.push(`
        <div class="progress-section">

          <h4>${section.name}</h4>

          ${renderCoreHeader()}
          ${coreItems.join("")}
        </div>
      `);
    }

  }); 

  //Calculate Percentage Completed
  const genEdPercent = genEdTotal === 0
    ? 0
    : Math.round((genEdCompleted / genEdTotal) * 100);

  const corePercent = coreTotal === 0
    ? 0
    : Math.round((coreCompleted / coreTotal) * 100);

  progressDiv.innerHTML = `
    <h3>General Education Requirements - ${genEdPercent}%</h3>
    <hr class="decorativeLine2">

    <div class="progress-section">
      ${renderCoreHeader()}
      ${genEdItems.length ? genEdItems.join("") : "<div>No Gen Ed requirements listed.</div>"}
    </div>

    <h3>Core Requirements - ${corePercent}%</h3>
    <hr class="decorativeLine3">

    ${coreSections.length ? coreSections.join("") : "<div>No core requirements listed.</div>"}
  `;
} 

document.getElementById("majorSearch").addEventListener("input", function () {
  const query = this.value.toLowerCase().trim();
  const results = document.getElementById("majorResults");

  results.innerHTML = "";

  // Always show dropdown when focused
  results.style.display = "block";

  // Filter majors
  let filtered = majors.filter(major =>
    major.major.toLowerCase().includes(query)
  );

  // Limit how many show (e.g., 6 at a time)
  filtered.slice(0, 6).forEach(major => {
    const div = document.createElement("div");
    div.className = "major-result";
    div.textContent = major.major;

    div.onclick = () => {
      document.getElementById("majorSearch").value = major.major;
      results.innerHTML = "";
      results.style.display = "none";
      selectMajor(major);
    };

    results.appendChild(div);
  });

  if (filtered.length === 0) {
    results.innerHTML = "<div class='major-result'>No results</div>";
  }
});