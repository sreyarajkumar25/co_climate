/**
 * Co-Climate Dashboard Main Logic & Mock Database Engine
 */

// Initialize all DB lists in LocalStorage if not present (Starting empty as requested)
function getApiBaseUrl() {
    return window.location.origin || 'http://localhost:5000';
}

const INITIAL_PROJECTS = [];
const INITIAL_SITES = [];
const INITIAL_MONITORING = [];
const INITIAL_MILESTONES = [];
const INITIAL_DOCS = [];
const INITIAL_ALERTS = [];
const MOCK_PHOTOS = [];

// Global session user profile
let currentUser = null;
const savedUser = sessionStorage.getItem("coclimate_user");

if (savedUser) {
    currentUser = JSON.parse(savedUser);
}

console.log("Current User:", currentUser);
let activeProjectId = "all";
let survivalChartInstance = null;
let plotsChartInstance = null;

// On Load Initializer
document.addEventListener("DOMContentLoaded", async () => {
    // 0. Theme bootstrap
    initializeTheme();

    // 1. Authentication guard
    checkAuthProtection();
    
    // 2. Local database initialization
    seedLocalDB();

    // 3. Fetch backend dashboard data if available
    await bootstrapDashboardData();

    // 4. Load monitoring data from MongoDB-backed backend when available
    await syncMonitoringDataFromBackend();
    
    // 5. User Interface initialization
    initDashboardUI();
    
    // 6. Handle initial view routing
    handleViewRouting();
    
    // 7. Update footer year
    document.getElementById("footer-year").textContent = new Date().getFullYear();
});

// Auth protection check
function checkAuthProtection() {
    const sessionToken = sessionStorage.getItem("coclimate_token");
    const sessionUser = sessionStorage.getItem("coclimate_user");
    
    if (!sessionToken || !sessionUser) {
        window.location.href = "login.html";
        return;
    }
    
    currentUser = JSON.parse(sessionUser);
    
    // Setup Nav profiles
    document.getElementById("nav-username").textContent = currentUser.name;
    document.getElementById("nav-userrole").textContent = formatRoleName(currentUser.role);
    document.getElementById("nav-avatar").textContent = currentUser.avatar;
    
    // Role based view modifications
    applyRolePermissions();
}

function formatRoleName(role) {
    if (role === 'admin') return 'Administrator';
    if (role === 'manager') return 'Project Manager';
    if (role === 'field_officer') return 'Field Officer';
    if (role === 'user') return 'Standard User';
    return role;
}

// Apply role restrictions
function applyRolePermissions() {
    const role = currentUser?.role;
    const adminLink = document.getElementById("sidebar-admin-link");
    const settingsLink = document.getElementById("sidebar-settings-link");
    const navReports = document.getElementById("nav-reports");
    const navMonitoring = document.getElementById("nav-monitoring");
    const navProjects = document.getElementById("nav-projects");
    const navMilestones = document.getElementById("nav-milestones");
    const createProjBtn = document.getElementById("btn-add-project");
    const createSiteBtn = document.getElementById("btn-add-site");
    const createMonBtn = document.getElementById("btn-add-monitoring");
    const createMilestoneBtn = document.getElementById("btn-add-milestone");
    const docUpload = document.getElementById("doc-upload-container");
    const docList = document.getElementById("doc-list-container");

    if (adminLink) adminLink.style.display = role === 'admin' ? 'block' : 'none';
    if (settingsLink) settingsLink.style.display = 'block';

    if (role === 'field_officer') {
        if (createProjBtn) createProjBtn.style.display = 'none';
        if (createSiteBtn) createSiteBtn.style.display = 'none';
        if (createMonBtn) createMonBtn.style.display = 'none';
        if (createMilestoneBtn) createMilestoneBtn.style.display = 'none';
        if (navReports) navReports.parentElement.style.display = 'none';
        if (navMonitoring) navMonitoring.parentElement.style.display = 'none';
        if (navProjects) navProjects.parentElement.style.display = 'block';
        if (navMilestones) navMilestones.parentElement.style.display = 'block';
        if (docUpload) docUpload.classList.add('d-none');
        if (docList) docList.className = 'col-lg-12';
        return;
    }

    if (role === 'manager') {
        if (createProjBtn) createProjBtn.style.display = 'inline-flex';
        if (createSiteBtn) createSiteBtn.style.display = 'inline-flex';
        if (createMonBtn) createMonBtn.style.display = 'inline-flex';
        if (createMilestoneBtn) createMilestoneBtn.style.display = 'inline-flex';
        if (navReports) navReports.parentElement.style.display = 'block';
        if (navMonitoring) navMonitoring.parentElement.style.display = 'block';
        if (navProjects) navProjects.parentElement.style.display = 'block';
        if (navMilestones) navMilestones.parentElement.style.display = 'block';
        if (docUpload) docUpload.classList.add('d-none');
        if (docList) docList.className = 'col-lg-12';
        return;
    }

    if (createProjBtn) createProjBtn.style.display = 'inline-flex';
    if (createSiteBtn) createSiteBtn.style.display = 'inline-flex';
    if (createMonBtn) createMonBtn.style.display = 'inline-flex';
    if (createMilestoneBtn) createMilestoneBtn.style.display = 'inline-flex';
    if (navReports) navReports.parentElement.style.display = 'block';
    if (navMonitoring) navMonitoring.parentElement.style.display = 'block';
    if (navProjects) navProjects.parentElement.style.display = 'block';
    if (navMilestones) navMilestones.parentElement.style.display = 'block';
    if (docUpload) docUpload.classList.remove('d-none');
    if (docList) docList.className = 'col-lg-8';
}
// Seed mock values in localstorage if not existing
function seedLocalDB() {
    if (!localStorage.getItem("cc_projects")) localStorage.setItem("cc_projects", JSON.stringify(INITIAL_PROJECTS));
    if (!localStorage.getItem("cc_sites")) localStorage.setItem("cc_sites", JSON.stringify(INITIAL_SITES));
    if (!localStorage.getItem("cc_monitoring")) localStorage.setItem("cc_monitoring", JSON.stringify(INITIAL_MONITORING));
    if (!localStorage.getItem("cc_milestones")) localStorage.setItem("cc_milestones", JSON.stringify(INITIAL_MILESTONES));
    if (!localStorage.getItem("cc_docs")) localStorage.setItem("cc_docs", JSON.stringify(INITIAL_DOCS));
    if (!localStorage.getItem("cc_alerts")) localStorage.setItem("cc_alerts", JSON.stringify(INITIAL_ALERTS));
}

async function bootstrapDashboardData() {
    try {
        const baseUrl = await getApiBaseUrl();
        const response = await fetch(`${baseUrl}/api/dashboard`);
        if (!response.ok) return;

        const data = await response.json();
        if (data && typeof data === 'object') {
            localStorage.setItem('cc_dashboard_summary', JSON.stringify(data));
            if (Array.isArray(data.projects)) {
                const projectSeed = data.projects.map((project, index) => ({
                    id: `project-${index + 1}`,
                    name: project.name,
                    manager: currentUser?.role === 'admin' ? 'Admin User' : 'Project Manager',
                    status: project.status,
                    progress: 70 + index * 8,
                    area: '120 ha',
                    createdDate: new Date().toISOString()
                }));
                localStorage.setItem('cc_projects', JSON.stringify(projectSeed));
            }
        }
    } catch (error) {
        console.warn('Dashboard bootstrap failed:', error);
    }
}

async function syncMonitoringDataFromBackend() {
    try {
        const baseUrl = await getApiBaseUrl();
        const response = await fetch(`${baseUrl}/api/monitoring`);
        if (!response.ok) return;

        const monitoring = await response.json();
        if (Array.isArray(monitoring)) {
            localStorage.setItem('cc_monitoring', JSON.stringify(monitoring));
            renderMonitoringTable();
        }
    } catch (error) {
        console.warn('Monitoring sync failed:', error);
    }
}

// UI Initialization
function initDashboardUI() {
    // Populate active project selector dropdown in header
    populateProjectSelector();
    
    // Render dashboard components
    renderDashboardStats();
    
    // Generate dashboard charts
    renderDashboardCharts();
    
    // Populate dropdowns inside CRUD forms
    populateFormSelectors();

    const monitoringModal = document.getElementById("modal-monitoring");
    if (monitoringModal) {
        monitoringModal.addEventListener("hidden.bs.modal", resetMonitoringCameraUI);
    }
}

// Populate header project filter
function populateProjectSelector() {
    const dropdown = document.getElementById("project-filter-dropdown");
    if (!dropdown) return;
    
    const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
    
    let html = `<option value="all">Global Workspace Overview</option>`;
    projects.forEach(p => {
        html += `<option value="${p.id}" ${p.id === activeProjectId ? 'selected' : ''}>${p.name}</option>`;
    });
    
    dropdown.innerHTML = html;
}

// Populate dropdown lists in CRUD Modals
function populateFormSelectors() {
    const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
    const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
    const users = JSON.parse(localStorage.getItem("coclimate_users")) || [];

    const milestoneSiteSelect = document.getElementById("milestone-site");
    if (milestoneSiteSelect) {
        let html = '<option value="">-- Select Site --</option>';
        sites.forEach(site => {
            const proj = projects.find(p => p.id === site.projectId);
            html += `<option value="${site.id}">${site.name}${proj ? ` (${proj.name})` : ''}</option>`;
        });
        milestoneSiteSelect.innerHTML = html;
    }

    // Project Managers select list in Project form
    const projManagerSelect = document.getElementById("project-manager");
    if (projManagerSelect) {
        let html = '';
        users.filter(u => u.role === 'manager' || u.role === 'admin').forEach(u => {
            html += `<option value="${u.name}">${u.name} (${formatRoleName(u.role)})</option>`;
        });
        projManagerSelect.innerHTML = html;
    }
    
    // Site Projects select list in Site form
    const siteProjectSelect = document.getElementById("site-project");
    if (siteProjectSelect) {
        let html = '<option value="">-- Choose Project --</option>';
        projects.forEach(p => {
            html += `<option value="${p.id}">${p.name}</option>`;
        });
        siteProjectSelect.innerHTML = html;
    }

    // Monitoring Site select list in Monitoring form
    const monSiteSelect = document.getElementById("monitoring-site");
    if (monSiteSelect) {
        let html = '<option value="">-- Choose Site Location --</option>';
        sites.forEach(s => {
            const proj = projects.find(p => p.id === s.projectId);
            html += `<option value="${s.id}">${s.name} (${proj ? proj.name : 'Unknown'})</option>`;
        });
        monSiteSelect.innerHTML = html;
        
        // Add event listener to auto select project
        monSiteSelect.addEventListener("change", (e) => {
            const selectedSiteId = e.target.value;
            const siteObj = sites.find(s => s.id === selectedSiteId);
            if (siteObj) {
                const projObj = projects.find(p => p.id === siteObj.projectId);
                document.getElementById("monitoring-project-display").value = projObj ? projObj.name : 'Unknown';
                document.getElementById("monitoring-project-id").value = siteObj.projectId;
            } else {
                document.getElementById("monitoring-project-display").value = '';
                document.getElementById("monitoring-project-id").value = '';
            }
        });
    }

    // Milestone Projects select list
    const msProjectSelect = document.getElementById("milestone-project");
    if (msProjectSelect) {
        let html = '<option value="">-- Choose Project --</option>';
        projects.forEach(p => {
            html += `<option value="${p.id}">${p.name}</option>`;
        });
        msProjectSelect.innerHTML = html;
    }

    // Report scope selector
    const repScopeSelect = document.getElementById("report-project");
    if (repScopeSelect) {
        let html = '<option value="all">All Restorations</option>';
        projects.forEach(p => {
            html += `<option value="${p.id}">${p.name}</option>`;
        });
        repScopeSelect.innerHTML = html;
    }
}

// Switch between dashboard and other CRUD views (Routing)
function navigate(viewId) {
    // Hide all views
    document.querySelectorAll(".app-view").forEach(view => {
        view.classList.add("d-none");
    });
    
    // Deactivate all navigation link classes
    document.querySelectorAll(".sidebar-link").forEach(link => {
        link.classList.remove("active");
    });
    
    // Display targeted view
    const viewSection = document.getElementById(`view-${viewId}`);
    if (viewSection) {
        viewSection.classList.remove("d-none");
    }
    
    // Highlight sidebar menu link
    // Match hash or custom IDs
    const sidebarLink = document.querySelector(`.sidebar-link[href="#${viewId}"]`);
    if (sidebarLink) {
        sidebarLink.classList.add("active");
    }

    // Update Header subtitle and title
    const pageTitle = document.getElementById("page-title");
    const pageSub = document.getElementById("page-subtitle");
    
    // Manage header elements based on active tab
    const dashActions = document.getElementById("dashboard-actions");
    if (viewId === 'dashboard') {
        dashActions.classList.remove("d-none");
        pageTitle.textContent = "Project Dashboard";
        updateHeaderSubtitle();
        // Refresh charts
        renderDashboardStats();
        renderDashboardCharts();
    } else {
        dashActions.classList.add("d-none");
        pageTitle.textContent = formatTitle(viewId);
        pageSub.innerHTML = `Forestry Monitoring System &raquo; ${formatTitle(viewId)} Registry`;
    }

    // Trigger View specific table loaders
    if (viewId === 'projects') renderProjectsTable();
    if (viewId === 'sites') renderSitesTable();
    if (viewId === 'monitoring') renderMonitoringTable();
    if (viewId === 'milestones') renderMilestonesTable();
    if (viewId === 'documents') renderEsgArchive();
    if (viewId === 'alerts') renderAlertsCenter();
    if (viewId === 'users') renderUsersConsole();
    if (viewId === 'settings') populateSettingsView();
}

function formatTitle(viewId) {
    if (viewId === 'esg') return 'ESG Sustainability Documents';
    if (viewId === 'users') return 'User Management Console';
    return viewId.charAt(0).toUpperCase() + viewId.slice(1);
}

// Router trigger for sidebar collapse
function toggleSidebar() {
    const sidebar = document.getElementById("sidebar");
    sidebar.classList.toggle("show");
}

// Handle URL hash changes
function handleViewRouting() {
    const hash = window.location.hash.replace("#", "");
    if (hash) {
        navigate(hash);
    } else {
        navigate("dashboard");
    }
}
window.addEventListener("hashchange", handleViewRouting);

// Project selector trigger recalculation
function handleProjectSelector(val) {
    activeProjectId = val;
    updateHeaderSubtitle();
    renderDashboardStats();
    renderDashboardCharts();
}

function updateHeaderSubtitle() {
    const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
    const pageSub = document.getElementById("page-subtitle");
    
    if (activeProjectId === "all") {
        pageSub.innerHTML = `<span>Global Restoration Campaign</span> <span class="badge bg-success rounded-pill ms-2">Global</span>`;
    } else {
        const proj = projects.find(p => p.id === activeProjectId);
        if (proj) {
            const statusClass = proj.status === 'active' ? 'badge-active' : (proj.status === 'completed' ? 'badge-completed' : 'badge-pending');
            pageSub.innerHTML = `<span>${proj.name}</span> <span class="badge ${statusClass} ms-2 text-capitalize">${proj.status}</span>`;
        }
    }
}

// ==========================================
// RENDER DATA: STATS & CARDS ON DASHBOARD
// ==========================================
function renderDashboardStats() {
    const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
    const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
    const monitoring = JSON.parse(localStorage.getItem("cc_monitoring")) || [];
    const milestones = JSON.parse(localStorage.getItem("cc_milestones")) || [];

    let scopedSites = sites;
    let scopedMon = monitoring;

    if (activeProjectId !== "all") {
        scopedSites = sites.filter(s => s.projectId === activeProjectId);
        const siteIds = scopedSites.map(s => s.id);
        scopedMon = monitoring.filter(m => siteIds.includes(m.siteId));
    }

    const totalArea = scopedSites.reduce((sum, s) => sum + Number(s.area || 0), 0);
    document.getElementById("stat-area").textContent = totalArea > 0 ? `${totalArea.toLocaleString()} Acres` : '0 Acres';

    let liveTrees = 0;
    let deadTrees = 0;
    scopedSites.forEach(site => {
        const siteLogs = scopedMon.filter(m => m.siteId === site.id);
        if (siteLogs.length > 0) {
            siteLogs.sort((a,b) => new Date(b.date) - new Date(a.date));
            const latest = siteLogs[0];
            liveTrees += Number(latest.liveTrees || 0);
            deadTrees += Number(latest.deadTrees || 0);
        }
    });

    const totalTrees = liveTrees + deadTrees;
    document.getElementById("stat-trees").textContent = totalTrees > 0 ? `${liveTrees.toLocaleString()} / ${deadTrees.toLocaleString()}` : '0 / 0';

    let totalAlive = 0;
    let totalCount = 0;
    scopedSites.forEach(site => {
        const siteLogs = scopedMon.filter(m => m.siteId === site.id);
        if (siteLogs.length > 0) {
            siteLogs.sort((a,b) => new Date(b.date) - new Date(a.date));
            const latest = siteLogs[0];
            totalAlive += Number(latest.liveTrees || 0);
            totalCount += Number(latest.liveTrees || 0) + Number(latest.deadTrees || 0);
        }
    });
    const survivalRateVal = totalCount > 0 ? Math.round((totalAlive / totalCount) * 100) : 0;
    document.getElementById("stat-survival").textContent = `${survivalRateVal}%`;

    // 4. Metric: Next Monitoring Date
    let nextDate = "";
    let daysLeftText = "";
    
    // Look up upcoming monitoring milestone
    let scopedMilestonesForNext = milestones;
    if (activeProjectId !== "all") {
        scopedMilestonesForNext = milestones.filter(m => m.projectId === activeProjectId);
    }
    const nextMonMilestone = scopedMilestonesForNext.find(m => m.status === 'upcoming' && m.name.toLowerCase().includes('monitoring'));
    if (nextMonMilestone) {
        nextDate = formatDateDisplay(nextMonMilestone.target);
        const diffTime = new Date(nextMonMilestone.target) - new Date();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        daysLeftText = diffDays > 0 ? `In ${diffDays} Days` : (diffDays === 0 ? "Today" : `${Math.abs(diffDays)} Days ago`);
    }
    
    document.getElementById("stat-next-date").textContent = nextDate;
    document.getElementById("stat-next-days").innerHTML = daysLeftText ? `<i class="bi bi-clock"></i> ${daysLeftText}` : '';

    // 5. Dashboard Milestones list render
    let scopedMilestones = milestones;
    if (activeProjectId !== "all") {
        scopedMilestones = milestones.filter(m => m.projectId === activeProjectId);
    }
    scopedMilestones.sort((a, b) => new Date(b.target || 0) - new Date(a.target || 0));

    const milestoneContainer = document.getElementById("dashboard-milestones");
    if (milestoneContainer) {
        if (scopedMilestones.length === 0) {
            milestoneContainer.innerHTML = `<div class="text-center text-muted py-4">No milestones scheduled</div>`;
        } else {
            let html = '';
            const visibleMilestones = currentUser?.role === 'field_officer' ? scopedMilestones.slice(0, 4) : scopedMilestones.slice(0, 3);
            visibleMilestones.forEach(ms => {
                const statusClass = ms.status === 'completed' ? 'badge-completed' : (ms.status === 'in_progress' ? 'badge-pending' : 'badge-pending');
                const textStyle = ms.status === 'completed' ? 'text-decoration-line-through text-muted' : '';
                const icon = ms.status === 'completed' ? 'bi-check-circle-fill text-success' : 'bi-circle text-muted';
                const detailText = currentUser?.role === 'field_officer'
                    ? `${ms.duration || '1 week'} • ${ms.outputType || 'text'} • ${ms.remarks || 'Task pending'}`
                    : `Target: ${formatDateDisplay(ms.target)}`;

                html += `
                    <div class="d-flex align-items-center justify-content-between border-bottom pb-2 mb-2">
                        <div class="d-flex align-items-center gap-2">
                            <i class="bi ${icon}"></i>
                            <div>
                                <div class="fw-semibold ${textStyle}" style="font-size:14px;">${ms.name}</div>
                                <div class="text-muted" style="font-size:11px;">${detailText}</div>
                            </div>
                        </div>
                        <span class="badge ${statusClass} text-capitalize">${ms.status.replace('_', ' ')}</span>
                    </div>
                `;
            });
            milestoneContainer.innerHTML = html;
        }
    }

    // 6. Recent Field Photos
    const photosContainer = document.getElementById("dashboard-photos");
    if (photosContainer) {
        let html = '';
        MOCK_PHOTOS.forEach(p => {
            html += `
                <div class="col-4">
                    <div class="field-photo-card">
                        <img src="${p.url}" class="field-photo-img" alt="Field Photo">
                        <div class="field-photo-overlay">
                            <span class="field-photo-date">${p.date}</span>
                            <span class="field-photo-meta">${p.loc}</span>
                        </div>
                    </div>
                </div>
            `;
        });
        photosContainer.innerHTML = html;
    }
}

// Format date into human readable
function formatDateDisplay(dStr) {
    if (!dStr) return 'N/A';
    const date = new Date(dStr);
    return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ==========================================
// CHART GENERATORS (CHART.JS)
// ==========================================
function renderDashboardCharts() {
    const monitoring = JSON.parse(localStorage.getItem("cc_monitoring")) || [];
    const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];

    let scopedSites = sites;
    let scopedMon = monitoring;
    if (activeProjectId !== "all") {
        scopedSites = sites.filter(s => s.projectId === activeProjectId);
        const siteIds = scopedSites.map(s => s.id);
        scopedMon = monitoring.filter(m => siteIds.includes(m.siteId));
    }

    const forecastTags = document.getElementById('weather-forecast-tags');
    const forecastAverage = document.getElementById('forecast-average');
    const mapFrame = document.getElementById('project-map-frame');
    const mapSiteStatus = document.getElementById('map-site-status');

    if (scopedSites.length > 0) {
        const activeSite = scopedSites[0];
        const lat = Number(activeSite.lat || 12.9716);
        const lon = Number(activeSite.long || 77.5946);
        if (mapFrame) mapFrame.src = `https://www.google.com/maps?q=${lat},${lon}&z=10&output=embed`;
        if (mapSiteStatus) mapSiteStatus.textContent = `${activeSite.name} pinned at ${lat.toFixed(4)}, ${lon.toFixed(4)}`;

        if (forecastTags) {
            fetchOpenMeteoWeather(lat, lon)
                .then(current => {
                    const { icon, label } = describeWeatherCode(current.weathercode);
                    const avgTemp = Math.round(current.temperature);
                    if (forecastAverage) forecastAverage.textContent = `Avg ${avgTemp}°C`;
                    forecastTags.innerHTML = `
                        <span class="badge bg-success-subtle text-success px-3 py-2">${icon} ${label}</span>
                        <span class="badge bg-light text-dark px-3 py-2">Wind ${Math.round(current.windspeed)} km/h</span>
                        <span class="badge bg-light text-dark px-3 py-2">Weekly Average ${avgTemp}°C</span>
                    `;
                })
                .catch(() => {
                    if (forecastAverage) forecastAverage.textContent = 'Weather unavailable';
                    forecastTags.innerHTML = '<span class="text-muted small">Forecast unavailable</span>';
                });
        }
    } else {
        if (forecastAverage) forecastAverage.textContent = 'No site selected';
        if (forecastTags) forecastTags.innerHTML = '<span class="text-muted small">No site coordinates to display</span>';
    }

    scopedMon.sort((a,b) => new Date(a.date) - new Date(b.date));

    const months = [];
    let dataPoints = [];

    if (scopedMon.length > 0) {
        const uniqueMonths = {};
        scopedMon.forEach(m => {
            const mName = new Date(m.date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
            if (!uniqueMonths[mName]) {
                uniqueMonths[mName] = [];
            }
            const alive = Number(m.liveTrees || 0);
            const total = Number(m.liveTrees || 0) + Number(m.deadTrees || 0);
            const survivalVal = total > 0 ? Math.round((alive / total) * 100) : Number(m.survival || 0);
            uniqueMonths[mName].push(survivalVal);
        });

        Object.keys(uniqueMonths).forEach(m => {
            months.push(m);
            const avg = uniqueMonths[m].reduce((sum, v) => sum + v, 0) / uniqueMonths[m].length;
            dataPoints.push(Math.round(avg));
        });
    } else {
        months.push("No Data Available");
        dataPoints.push(0);
    }

    const lineCtx = document.getElementById('survivalChart');
    if (lineCtx) {
        if (survivalChartInstance) {
            survivalChartInstance.destroy();
        }
        
        survivalChartInstance = new Chart(lineCtx, {
            type: 'line',
            data: {
                labels: months,
                datasets: [{
                    label: 'Survival Rate (%)',
                    data: dataPoints,
                    borderColor: '#2E7D32',
                    backgroundColor: 'rgba(46, 125, 50, 0.05)',
                    tension: 0.3,
                    fill: true,
                    borderWidth: 3,
                    pointBackgroundColor: '#2E7D32',
                    pointRadius: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        min: 0,
                        max: 100,
                        ticks: { callback: value => value + '%' }
                    }
                }
            }
        });
    }

    let goodPlots = 0;
    let modPlots = 0;
    let badPlots = 0;

    if (scopedMon.length > 0) {
        scopedSites.forEach(site => {
            const logs = scopedMon.filter(m => m.siteId === site.id);
            if (logs.length > 0) {
                logs.sort((a,b) => new Date(b.date) - new Date(a.date));
                const latest = logs[0];
                const alive = Number(latest.liveTrees || 0);
                const total = Number(latest.liveTrees || 0) + Number(latest.deadTrees || 0);
                const rate = total > 0 ? Math.round((alive / total) * 100) : Number(latest.survival || 0);
                if (rate >= 80) goodPlots++;
                else if (rate >= 60) modPlots++;
                else badPlots++;
            }
        });
    }

    const totalPlotsCount = goodPlots + modPlots + badPlots;
    const centerTxt = document.getElementById("doughnut-center-count");
    if (centerTxt) centerTxt.textContent = totalPlotsCount;

    // Render legend
    const legendContainer = document.getElementById("doughnut-legend-container");
    if (legendContainer) {
        const getPct = (v) => totalPlotsCount > 0 ? Math.round((v / totalPlotsCount) * 100) : 0;
        legendContainer.innerHTML = `
            <div class="d-flex justify-content-between mb-1" style="font-size:12px;">
                <span class="text-muted"><i class="bi bi-circle-fill text-success me-1"></i> Good (&ge;80%)</span>
                <strong>${goodPlots} (${getPct(goodPlots)}%)</strong>
            </div>
            <div class="d-flex justify-content-between mb-1" style="font-size:12px;">
                <span class="text-muted"><i class="bi bi-circle-fill text-warning me-1"></i> Moderate (60-79%)</span>
                <strong>${modPlots} (${getPct(modPlots)}%)</strong>
            </div>
            <div class="d-flex justify-content-between" style="font-size:12px;">
                <span class="text-muted"><i class="bi bi-circle-fill text-danger me-1"></i> Needs Attention (&lt;60%)</span>
                <strong>${badPlots} (${getPct(badPlots)}%)</strong>
            </div>
        `;
    }

    const doughnutCtx = document.getElementById('plotsChart');
    if (doughnutCtx) {
        if (plotsChartInstance) {
            plotsChartInstance.destroy();
        }
        
        let doughnutData = [goodPlots, modPlots, badPlots];
        let doughnutColors = ['#28A745', '#FFC107', '#DC3545'];
        let doughnutLabels = ['Good', 'Moderate', 'Needs Attention'];
        
        if (totalPlotsCount === 0) {
            doughnutData = [1];
            doughnutColors = ['#E2E8F0'];
            doughnutLabels = ['No Data Available'];
        }

        plotsChartInstance = new Chart(doughnutCtx, {
            type: 'doughnut',
            data: {
                labels: doughnutLabels,
                datasets: [{
                    data: doughnutData,
                    backgroundColor: doughnutColors,
                    borderWidth: 2,
                    borderColor: 'var(--card-bg)'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '75%',
                plugins: {
                    legend: { display: false }
                }
            }
        });
    }
}

// ==========================================
// PROJECTS MODULE (CRUD HANDLERS)
// ==========================================
function renderProjectsTable() {
    const list = JSON.parse(localStorage.getItem("cc_projects")) || [];
    const tbody = document.getElementById("projects-table-body");
    if (!tbody) return;
    
    let html = '';
    if (list.length === 0) {
        html = `<tr><td colspan="8" class="text-center text-muted py-4">No projects registered.</td></tr>`;
    } else {
        list.forEach(p => {
            const statusClass = p.status === 'active' ? 'badge-active' : (p.status === 'completed' ? 'badge-completed' : 'badge-pending');
            
            // Generate Action buttons based on Role permissions
            let actionButtons = '';
            if (currentUser.role === 'admin' || currentUser.role === 'manager') {
                actionButtons = `
                    <button class="btn btn-sm btn-outline-success me-1" data-bs-toggle="modal" data-bs-target="#modal-project" onclick="prepareProjectModal('edit', '${p.id}')"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteProject('${p.id}')"><i class="bi bi-trash"></i></button>
                `;
            } else {
                actionButtons = `<button class="btn btn-sm btn-outline-secondary" onclick="alert('View-Only: You do not have permissions to modify projects.')"><i class="bi bi-lock"></i> Restricted</button>`;
            }

            html += `
                <tr>
                    <td class="fw-semibold" data-label="Project Name">${p.name}</td>
                    <td data-label="Location">${p.location}</td>
                    <td data-label="Area (Acres)">${p.area}</td>
                    <td data-label="Start Date">${formatDateDisplay(p.start)}</td>
                    <td data-label="End Date">${formatDateDisplay(p.end)}</td>
                    <td data-label="Status"><span class="badge ${statusClass} text-capitalize">${p.status}</span></td>
                    <td data-label="Manager">${p.manager}</td>
                    <td class="text-end" data-label="Actions">${actionButtons}</td>
                </tr>
            `;
        });
    }
    
    tbody.innerHTML = html;
}

function prepareProjectModal(mode, id = null) {
    const title = document.getElementById("modal-project-title");
    const form = document.getElementById("form-project");
    form.reset();
    
    populateFormSelectors(); // Ensure selectors are updated
    
    if (mode === 'add') {
        title.textContent = "Create Forest Restoration Project";
        document.getElementById("project-id").value = "";
    } else {
        title.textContent = "Edit Project Parameters";
        const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
        const p = projects.find(item => item.id === id);
        if (p) {
            document.getElementById("project-id").value = p.id;
            document.getElementById("project-name").value = p.name;
            document.getElementById("project-desc").value = p.desc;
            document.getElementById("project-location").value = p.location;
            document.getElementById("project-area").value = p.area;
            document.getElementById("project-start").value = p.start;
            document.getElementById("project-end").value = p.end;
            document.getElementById("project-manager").value = p.manager;
            document.getElementById("project-status").value = p.status;
        }
    }
}

async function handleProjectSubmit(event) {
    event.preventDefault();
    const id = document.getElementById("project-id").value;
    const name = document.getElementById("project-name").value.trim();
    const desc = document.getElementById("project-desc").value.trim();
    const location = document.getElementById("project-location").value.trim();
    const area = document.getElementById("project-area").value;
    const start = document.getElementById("project-start").value;
    const end = document.getElementById("project-end").value;
    const manager = document.getElementById("project-manager").value;
    const status = document.getElementById("project-status").value;
    
    const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
    const projectPayload = { id: id || "proj-" + Math.floor(1000 + Math.random() * 9000), name, desc, location, area, start, end, status, manager };
    
    if (id) {
        const index = projects.findIndex(p => p.id === id);
        if (index !== -1) {
            projects[index] = { ...projects[index], ...projectPayload };
        }
    } else {
        projects.push(projectPayload);
    }
    
    localStorage.setItem("cc_projects", JSON.stringify(projects));

    try {
        const baseUrl = await getApiBaseUrl();
        await fetch(`${baseUrl}/api/projects`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(projectPayload)
        });
    } catch (error) {
        console.warn('Project backend sync failed:', error);
    }
    
    const modalEl = document.getElementById("modal-project");
    const modalInstance = bootstrap.Modal.getInstance(modalEl);
    if (modalInstance) modalInstance.hide();
    
    renderProjectsTable();
    populateProjectSelector();
}

async function deleteProject(id) {
    if (!confirm("Are you sure you want to delete this project? All associated sites and records will remain but lose direct project bindings.")) return;
    
    let projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
    projects = projects.filter(p => p.id !== id);
    localStorage.setItem("cc_projects", JSON.stringify(projects));

    try {
        const baseUrl = await getApiBaseUrl();
        await fetch(`${baseUrl}/api/projects/${id}`, { method: 'DELETE' });
    } catch (error) {
        console.warn('Project delete sync failed:', error);
    }
    
    renderProjectsTable();
    populateProjectSelector();
}

// ==========================================
// SITES MODULE (CRUD HANDLERS)
// ==========================================
function renderSitesTable() {
    const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
    const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
    const tbody = document.getElementById("sites-table-body");
    if (!tbody) return;
    
    let html = '';
    if (sites.length === 0) {
        html = `<tr><td colspan="7" class="text-center text-muted py-4">No monitoring sites configured.</td></tr>`;
    } else {
        sites.forEach(s => {
            const proj = projects.find(p => p.id === s.projectId);
            const projName = proj ? proj.name : 'Unassigned Project';
            const weatherSummary = s.lat && s.long ? getCachedSiteWeatherSummary(s.lat, s.long) : 'No coordinates';
            
            let actionButtons = '';
            if (currentUser.role === 'admin' || currentUser.role === 'manager') {
                actionButtons = `
                    <button class="btn btn-sm btn-outline-success me-1" data-bs-toggle="modal" data-bs-target="#modal-site" onclick="prepareSiteModal('edit', '${s.id}')"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteSite('${s.id}')"><i class="bi bi-trash"></i></button>
                `;
            } else {
                actionButtons = `<span class="badge bg-secondary">View Only</span>`;
            }

            html += `
                <tr>
                    <td class="fw-semibold" data-label="Site Name">${s.name}</td>
                    <td data-label="Associated Project">${projName}</td>
                    <td data-label="Location">${s.location}</td>
                    <td data-label="Coordinates (Lat / Long)"><code class="text-success">${s.lat}, ${s.long}</code></td>
                    <td data-label="Area (Acres)">${s.area} Acres</td>
                    <td id="site-weather-${s.id}" data-label="Weather"><span class="text-muted small">${weatherSummary}</span></td>
                    <td class="text-end" data-label="Actions">${actionButtons}</td>
                </tr>
            `;
        });
    }
    
    tbody.innerHTML = html;
}

// --- Open-Meteo weather integration ---
const WEATHER_CACHE_KEY = 'coclimate_weather_cache';
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;

function getCachedSiteWeatherSummary(lat, lon) {
    const cache = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || '{}');
    const key = `${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`;
    const item = cache[key];

    if (!item) {
        return 'Cached off';
    }

    if (Date.now() - item.timestamp > WEATHER_CACHE_TTL_MS) {
        return 'Cached off';
    }

    const { icon, label, temp } = item;
    return `${icon} ${Math.round(temp)}°C · ${label}`;
}

function cacheSiteWeather(lat, lon, current) {
    const cache = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || '{}');
    const key = `${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`;
    const { icon, label } = describeWeatherCode(current.weathercode);

    cache[key] = {
        icon,
        label,
        temp: current.temperature,
        timestamp: Date.now()
    };

    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(cache));
    return { icon, label };
}

// Minimal mapping of Open-Meteo WMO weather codes to an emoji + label
function describeWeatherCode(code) {
    const map = {
        0: { icon: '☀️', label: 'Clear sky' },
        1: { icon: '🌤️', label: 'Mainly clear' },
        2: { icon: '⛅', label: 'Partly cloudy' },
        3: { icon: '☁️', label: 'Overcast' },
        45: { icon: '🌫️', label: 'Fog' },
        48: { icon: '🌫️', label: 'Fog' },
        51: { icon: '🌦️', label: 'Light drizzle' },
        53: { icon: '🌦️', label: 'Drizzle' },
        55: { icon: '🌦️', label: 'Dense drizzle' },
        61: { icon: '🌧️', label: 'Light rain' },
        63: { icon: '🌧️', label: 'Rain' },
        65: { icon: '🌧️', label: 'Heavy rain' },
        71: { icon: '🌨️', label: 'Light snow' },
        73: { icon: '🌨️', label: 'Snow' },
        75: { icon: '🌨️', label: 'Heavy snow' },
        80: { icon: '🌦️', label: 'Rain showers' },
        81: { icon: '🌦️', label: 'Rain showers' },
        82: { icon: '⛈️', label: 'Violent showers' },
        95: { icon: '⛈️', label: 'Thunderstorm' },
        96: { icon: '⛈️', label: 'Thunderstorm w/ hail' },
        99: { icon: '⛈️', label: 'Thunderstorm w/ hail' }
    };
    return map[code] || { icon: '🌡️', label: 'Weather' };
}

async function fetchOpenMeteoWeather(lat, lon) {
    const cache = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || '{}');
    const key = `${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`;
    const cached = cache[key];

    if (cached && Date.now() - cached.timestamp < WEATHER_CACHE_TTL_MS) {
        return {
            temperature: cached.temp,
            windspeed: 0,
            weathercode: cached.weathercode || 0
        };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!response.ok) throw new Error('Open-Meteo request failed');
        const data = await response.json();
        const current = data.current_weather;
        cacheSiteWeather(lat, lon, current);
        cache[key] = { ...cache[key], weathercode: current.weathercode, timestamp: Date.now() };
        localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(cache));
        return current;
    } catch (error) {
        clearTimeout(timeoutId);
        if (cached) {
            return {
                temperature: cached.temp,
                windspeed: 0,
                weathercode: cached.weathercode || 0
            };
        }
        throw error;
    }
}

async function loadSiteWeather(siteId, lat, lon) {
    const cell = document.getElementById(`site-weather-${siteId}`);
    if (!cell) return;

    const summary = getCachedSiteWeatherSummary(lat, lon);
    if (summary !== 'Cached off') {
        cell.innerHTML = `<span class="text-muted small">${summary}</span>`;
        return;
    }

    try {
        const current = await fetchOpenMeteoWeather(lat, lon);
        const { icon, label } = cacheSiteWeather(lat, lon, current);
        cell.innerHTML = `<span title="${label}">${icon} ${Math.round(current.temperature)}°C</span>`;
    } catch (error) {
        console.warn('Open-Meteo fetch failed for site', siteId, error);
        cell.innerHTML = `<span class="text-muted small">Unavailable</span>`;
    }
}

// --- Geolocation API + Nominatim (OpenStreetMap) integration ---

function useMyLocationForSite() {
    const statusEl = document.getElementById("site-location-status");

    if (!navigator.geolocation) {
        if (statusEl) statusEl.textContent = "Geolocation is not supported by this browser.";
        return;
    }

    if (statusEl) statusEl.textContent = "Fetching your current location...";

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            document.getElementById("site-lat").value = lat.toFixed(6);
            document.getElementById("site-long").value = lon.toFixed(6);

            if (statusEl) statusEl.textContent = "Location captured. Looking up address...";

            try {
                const address = await reverseGeocodeNominatim(lat, lon);
                if (address) {
                    document.getElementById("site-location").value = address;
                }
                if (statusEl) statusEl.textContent = "Location and address filled in from GPS.";
            } catch (error) {
                console.warn("Reverse geocoding failed:", error);
                if (statusEl) statusEl.textContent = "Location captured, but address lookup failed.";
            }

            previewSiteWeather();
        },
        (error) => {
            console.warn("Geolocation error:", error);
            if (statusEl) statusEl.textContent = "Unable to get your location. Please allow location permissions and try again.";
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

async function reverseGeocodeNominatim(lat, lon) {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=14&addressdetails=1`;
    const response = await fetch(url, {
        headers: { 'Accept': 'application/json' }
    });
    if (!response.ok) throw new Error('Nominatim reverse geocoding failed');
    const data = await response.json();
    return data.display_name || null;
}

async function findCoordinatesFromLocationName() {
    const query = document.getElementById("site-location").value.trim();
    const statusEl = document.getElementById("site-geocode-status");

    if (!query) {
        if (statusEl) statusEl.textContent = "Type a place name first, then click Find Coordinates.";
        return;
    }

    if (statusEl) statusEl.textContent = "Searching OpenStreetMap...";

    try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`;
        const response = await fetch(url, {
            headers: { 'Accept': 'application/json' }
        });
        if (!response.ok) throw new Error('Nominatim search failed');
        const results = await response.json();

        if (results.length === 0) {
            if (statusEl) statusEl.textContent = "No matching location found. Try a more specific name.";
            return;
        }

        const best = results[0];
        document.getElementById("site-lat").value = Number(best.lat).toFixed(6);
        document.getElementById("site-long").value = Number(best.lon).toFixed(6);
        if (statusEl) statusEl.textContent = `Matched: ${best.display_name}`;

        previewSiteWeather();
    } catch (error) {
        console.warn("Nominatim search error:", error);
        if (statusEl) statusEl.textContent = "Location lookup failed. Please try again.";
    }
}

// --- Live weather preview inside the Site modal (Open-Meteo) ---

let siteWeatherPreviewTimeout = null;

function previewSiteWeather() {
    const lat = document.getElementById("site-lat").value;
    const lon = document.getElementById("site-long").value;
    const wrapper = document.getElementById("site-weather-preview-wrapper");
    const preview = document.getElementById("site-weather-preview");

    if (!lat || !lon || !wrapper || !preview) {
        if (wrapper) wrapper.style.display = "none";
        return;
    }

    // Debounce so we don't hammer the API while typing
    clearTimeout(siteWeatherPreviewTimeout);
    siteWeatherPreviewTimeout = setTimeout(async () => {
        preview.textContent = "Checking current weather...";
        wrapper.style.display = "block";
        try {
            const current = await fetchOpenMeteoWeather(lat, lon);
            const { icon, label } = describeWeatherCode(current.weathercode);
            preview.innerHTML = `${icon} <strong>${Math.round(current.temperature)}°C</strong> &middot; ${label} &middot; Wind ${Math.round(current.windspeed)} km/h`;
        } catch (error) {
            console.warn("Weather preview failed:", error);
            preview.textContent = "Weather preview unavailable.";
        }
    }, 500);
}

function prepareSiteModal(mode, id = null) {
    const title = document.getElementById("modal-site-title");
    const form = document.getElementById("form-site");
    form.reset();

    const locStatus = document.getElementById("site-location-status");
    const geoStatus = document.getElementById("site-geocode-status");
    const weatherWrapper = document.getElementById("site-weather-preview-wrapper");
    if (locStatus) locStatus.textContent = "";
    if (geoStatus) geoStatus.textContent = "";
    if (weatherWrapper) weatherWrapper.style.display = "none";
    
    populateFormSelectors();
    
    if (mode === 'add') {
        title.textContent = "Add Planted Site Area";
        document.getElementById("site-id").value = "";
    } else {
        title.textContent = "Edit Site Parameters";
        const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
        const s = sites.find(item => item.id === id);
        if (s) {
            document.getElementById("site-id").value = s.id;
            document.getElementById("site-name").value = s.name;
            document.getElementById("site-project").value = s.projectId;
            document.getElementById("site-location").value = s.location;
            document.getElementById("site-lat").value = s.lat;
            document.getElementById("site-long").value = s.long;
            document.getElementById("site-area").value = s.area;
            previewSiteWeather();
        }
    }
}

async function handleSiteSubmit(event) {
    event.preventDefault();
    const id = document.getElementById("site-id").value;
    const name = document.getElementById("site-name").value.trim();
    const projectId = document.getElementById("site-project").value;
    const location = document.getElementById("site-location").value.trim();
    const lat = document.getElementById("site-lat").value;
    const long = document.getElementById("site-long").value;
    const area = document.getElementById("site-area").value;
    
    const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
    const sitePayload = { id: id || "site-" + Math.floor(1000 + Math.random() * 9000), name, projectId, location, lat, long, area };
    
    if (id) {
        const index = sites.findIndex(s => s.id === id);
        if (index !== -1) {
            sites[index] = { ...sites[index], ...sitePayload };
        }
    } else {
        sites.push(sitePayload);
    }
    
    localStorage.setItem("cc_sites", JSON.stringify(sites));

    try {
        const baseUrl = await getApiBaseUrl();
        await fetch(`${baseUrl}/api/sites`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(sitePayload)
        });
    } catch (error) {
        console.warn('Site backend sync failed:', error);
    }
    
    const modalEl = document.getElementById("modal-site");
    const modalInstance = bootstrap.Modal.getInstance(modalEl);
    if (modalInstance) modalInstance.hide();
    
    renderSitesTable();
}

async function deleteSite(id) {
    if (!confirm("Delete this site? Historical monitoring logs for this site will lose binding but remain stored.")) return;
    let sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
    sites = sites.filter(s => s.id !== id);
    localStorage.setItem("cc_sites", JSON.stringify(sites));

    try {
        const baseUrl = await getApiBaseUrl();
        await fetch(`${baseUrl}/api/sites/${id}`, { method: 'DELETE' });
    } catch (error) {
        console.warn('Site delete sync failed:', error);
    }

    renderSitesTable();
}

// ==========================================
// MONITORING MODULE (CRUD HANDLERS)
// ==========================================
let simulatedPhotoBase64 = "";
let monitoringCameraStream = null;

function stopMonitoringCamera() {
    if (monitoringCameraStream) {
        monitoringCameraStream.getTracks().forEach(track => track.stop());
        monitoringCameraStream = null;
    }

    const previewVideo = document.getElementById("monitoring-camera-preview");
    if (previewVideo) {
        previewVideo.srcObject = null;
    }
}

function resetMonitoringCameraUI() {
    stopMonitoringCamera();

    const previewWrapper = document.getElementById("monitoring-camera-preview-wrapper");
    const capturedPreviewContainer = document.getElementById("monitoring-captured-preview-container");
    const retakeBtn = document.getElementById("monitoring-retake-btn");
    const useBtn = document.getElementById("monitoring-use-btn");
    const captureBtn = document.querySelector("#monitoring-camera-preview-wrapper .btn-primary-green");

    if (previewWrapper) previewWrapper.classList.add("d-none");
    if (capturedPreviewContainer) capturedPreviewContainer.classList.add("d-none");
    if (retakeBtn) retakeBtn.classList.add("d-none");
    if (useBtn) useBtn.classList.add("d-none");
    if (captureBtn) captureBtn.classList.remove("d-none");
}

function openMonitoringCamera() {
    const previewWrapper = document.getElementById("monitoring-camera-preview-wrapper");
    const previewVideo = document.getElementById("monitoring-camera-preview");

    if (!previewWrapper || !previewVideo) return;

    resetMonitoringCameraUI();
    previewWrapper.classList.remove("d-none");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("Camera access is not supported in this browser.");
        return;
    }

    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false })
        .then(stream => {
            monitoringCameraStream = stream;
            previewVideo.srcObject = stream;
            previewVideo.play().catch(() => {});
        })
        .catch(error => {
            console.error("Camera access error:", error);
            alert("Unable to access the camera. Please allow camera permissions and try again.");
        });
}

function captureMonitoringPhoto() {
    const previewVideo = document.getElementById("monitoring-camera-preview");
    const previewWrapper = document.getElementById("monitoring-camera-preview-wrapper");
    const capturedPreviewContainer = document.getElementById("monitoring-captured-preview-container");
    const capturedPreviewImg = document.getElementById("monitoring-captured-preview");
    const retakeBtn = document.getElementById("monitoring-retake-btn");
    const useBtn = document.getElementById("monitoring-use-btn");
    const captureBtn = document.querySelector("#monitoring-camera-preview-wrapper .btn-primary-green");

    if (!previewVideo || !previewVideo.videoWidth || !previewVideo.videoHeight) {
        alert("Camera preview is not ready yet.");
        return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = previewVideo.videoWidth;
    canvas.height = previewVideo.videoHeight;
    const context = canvas.getContext("2d");
    context.drawImage(previewVideo, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/png");
    simulatedPhotoBase64 = dataUrl;

    if (capturedPreviewImg) capturedPreviewImg.src = dataUrl;
    if (capturedPreviewContainer) capturedPreviewContainer.classList.remove("d-none");
    if (previewWrapper) previewWrapper.classList.add("d-none");
    if (captureBtn) captureBtn.classList.add("d-none");
    if (retakeBtn) retakeBtn.classList.remove("d-none");
    if (useBtn) useBtn.classList.remove("d-none");

    stopMonitoringCamera();

    const previewContainer = document.getElementById("monitoring-img-preview-container");
    const previewImg = document.getElementById("monitoring-img-preview");
    if (previewContainer && previewImg) {
        previewImg.src = dataUrl;
        previewContainer.classList.remove("d-none");
    }
}

function retakeMonitoringPhoto() {
    const capturedPreviewContainer = document.getElementById("monitoring-captured-preview-container");
    if (capturedPreviewContainer) {
        capturedPreviewContainer.classList.add("d-none");
    }

    const previewWrapper = document.getElementById("monitoring-camera-preview-wrapper");
    const retakeBtn = document.getElementById("monitoring-retake-btn");
    const useBtn = document.getElementById("monitoring-use-btn");
    const captureBtn = document.querySelector("#monitoring-camera-preview-wrapper .btn-primary-green");

    if (previewWrapper) previewWrapper.classList.remove("d-none");
    if (retakeBtn) retakeBtn.classList.add("d-none");
    if (useBtn) useBtn.classList.add("d-none");
    if (captureBtn) captureBtn.classList.remove("d-none");

    openMonitoringCamera();
}

function useMonitoringCapturedPhoto() {
    const previewContainer = document.getElementById("monitoring-img-preview-container");
    const previewImg = document.getElementById("monitoring-img-preview");
    const retakeBtn = document.getElementById("monitoring-retake-btn");
    const useBtn = document.getElementById("monitoring-use-btn");
    const previewWrapper = document.getElementById("monitoring-camera-preview-wrapper");

    if (previewContainer && previewImg && simulatedPhotoBase64) {
        previewImg.src = simulatedPhotoBase64;
        previewContainer.classList.remove("d-none");
    }

    if (previewWrapper) previewWrapper.classList.add("d-none");
    if (retakeBtn) retakeBtn.classList.remove("d-none");
    if (useBtn) useBtn.classList.add("d-none");
}

function renderMonitoringTable() {
    const monitoring = JSON.parse(localStorage.getItem("cc_monitoring")) || [];
    const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
    const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
    const tbody = document.getElementById("monitoring-table-body");
    
    // Toggle action columns header for Field Officers/Users who cannot edit/delete past items
    const actHeader = document.getElementById("monitoring-actions-header");
    if (currentUser.role === 'field_officer' || currentUser.role === 'user') {
        if (actHeader) actHeader.style.display = "none";
    } else {
        if (actHeader) actHeader.style.display = "table-cell";
    }

    if (!tbody) return;
    
    let html = '';
    if (monitoring.length === 0) {
        html = `<tr><td colspan="8" class="text-center text-muted py-4">No monitoring journal records.</td></tr>`;
    } else {
        // Sort newest date first
        monitoring.sort((a,b) => new Date(b.date) - new Date(a.date));
        
        monitoring.forEach(m => {
            const site = sites.find(s => s.id === m.siteId);
            const proj = projects.find(p => p.id === m.projectId);
            const siteDisplay = site ? `${site.name} <br><small class="text-muted">${proj ? proj.name : 'Unknown'}</small>` : 'Unknown Site';
            
            // Survival rate style color
            let rateClass = 'text-success';
            if (Number(m.survival) < 60) rateClass = 'text-danger font-weight-bold';
            else if (Number(m.survival) < 80) rateClass = 'text-warning';

            // Render photo thumbnails
            const photoHtml = m.photo 
                ? `<img src="${m.photo}" class="rounded border" style="width: 50px; height: 35px; object-fit: cover; cursor: pointer;" onclick="viewFullImage('${m.photo}')">` 
                : `<span class="text-muted" style="font-size:11px;">No Photo</span>`;

            // Field Officer can only view records. Manager and Admin can delete.
            let actionBtnHtml = '';
            if (currentUser.role !== 'field_officer' && currentUser.role !== 'user') {
                actionBtnHtml = `
                    <td class="text-end">
                        <button class="btn btn-sm btn-outline-success me-1" data-bs-toggle="modal" data-bs-target="#modal-monitoring" onclick="prepareMonitoringModal('edit', '${m.id}')"><i class="bi bi-pencil"></i></button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteMonitoring('${m.id}')"><i class="bi bi-trash"></i></button>
                    </td>
                `;
            }

            const computedSurvival = m.survival || Math.round(((Number(m.liveTrees || m.trees || 0) / Math.max(1, Number(m.liveTrees || m.trees || 0) + Number(m.deadTrees || 0))) * 100));
            const scoreValue = m.score || '—';

            html += `
                <tr>
                    <td>${formatDateDisplay(m.date)}</td>
                    <td>${siteDisplay}</td>
                    <td>${m.officer}</td>
                    <td class="${rateClass}" style="font-weight: 600;">${computedSurvival}%</td>
                    <td>${Number(m.liveTrees || m.trees).toLocaleString()} / ${Number(m.deadTrees || 0).toLocaleString()}</td>
                    <td>${scoreValue}</td>
                    <td><span class="d-inline-block text-truncate" style="max-width: 250px;" title="${m.remarks}">${m.remarks}</span></td>
                    <td>${photoHtml}</td>
                    ${actionBtnHtml}
                </tr>
            `;
        });
    }
    
    tbody.innerHTML = html;
}

function previewFieldImage(input) {
    const file = input.files[0];
    const previewContainer = document.getElementById("monitoring-img-preview-container");
    const previewImg = document.getElementById("monitoring-img-preview");
    
    resetMonitoringCameraUI();

    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            simulatedPhotoBase64 = e.target.result;
            previewImg.src = simulatedPhotoBase64;
            previewContainer.classList.remove("d-none");
        }
        reader.readAsDataURL(file);
    } else {
        simulatedPhotoBase64 = "";
        previewContainer.classList.add("d-none");
    }
}

function viewFullImage(src) {
    const w = window.open();
    w.document.write(`<img src="${src}" style="max-width: 100%; height: auto; display: block; margin: 20px auto; border-radius: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.3);">`);
    w.document.title = "Co-Climate Field Photo Preview";
}

function prepareMonitoringModal(mode, id = null) {
    const title = document.getElementById("modal-monitoring-title");
    const form = document.getElementById("form-monitoring");
    form.reset();
    
    simulatedPhotoBase64 = "";
    resetMonitoringCameraUI();
    document.getElementById("monitoring-img-preview-container").classList.add("d-none");
    
    populateFormSelectors();
    
    // Lock officer name to current session user
    document.getElementById("monitoring-officer").value = currentUser.name;
    
    if (mode === 'add') {
        title.textContent = "Log Field Monitoring Record";
        document.getElementById("monitoring-id").value = "";
        document.getElementById("monitoring-date").value = new Date().toISOString().split('T')[0];
    } else {
        title.textContent = "Edit Monitoring Parameters";
        const monitoring = JSON.parse(localStorage.getItem("cc_monitoring")) || [];
        const m = monitoring.find(item => item.id === id);
        if (m) {
            document.getElementById("monitoring-id").value = m.id;
            document.getElementById("monitoring-date").value = m.date;
            document.getElementById("monitoring-officer").value = m.officer;
            document.getElementById("monitoring-site").value = m.siteId;
            document.getElementById("monitoring-survival").value = m.survival;
            document.getElementById("monitoring-trees").value = m.trees;
            document.getElementById("monitoring-remarks").value = m.remarks;
            document.getElementById("monitoring-project-id").value = m.projectId;
            
            const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
            const proj = projects.find(p => p.id === m.projectId);
            document.getElementById("monitoring-project-display").value = proj ? proj.name : 'Unknown';

            if (m.photo) {
                simulatedPhotoBase64 = m.photo;
                const previewImg = document.getElementById("monitoring-img-preview");
                previewImg.src = m.photo;
                document.getElementById("monitoring-img-preview-container").classList.remove("d-none");
            }
        }
    }
}

async function handleMonitoringSubmit(event) {
    event.preventDefault();
    const id = document.getElementById("monitoring-id").value;
    const date = document.getElementById("monitoring-date").value;
    const siteId = document.getElementById("monitoring-site").value;
    const projectId = document.getElementById("monitoring-project-id").value;
    const survival = document.getElementById("monitoring-survival").value;
    const trees = document.getElementById("monitoring-trees").value;
    const deadTrees = document.getElementById("monitoring-dead-trees").value || 0;
    const score = document.getElementById("monitoring-score").value || 0;
    const remarks = document.getElementById("monitoring-remarks").value.trim();
    const officer = currentUser.name;

    const monitoring = JSON.parse(localStorage.getItem("cc_monitoring")) || [];
    const recordPayload = {
        id: id || "mon-" + Math.floor(1000 + Math.random() * 9000),
        date,
        siteId,
        projectId,
        survival,
        trees,
        liveTrees: trees,
        deadTrees,
        score,
        officer,
        remarks,
        photo: simulatedPhotoBase64
    };
    
    if (id) {
        const index = monitoring.findIndex(m => m.id === id);
        if (index !== -1) {
            monitoring[index] = { ...monitoring[index], ...recordPayload };
        }
    } else {
        monitoring.push(recordPayload);
        
        // Dynamic trigger: Create auto alerts if survival rate is critically low
        if (Number(survival) < 80) {
            const alerts = JSON.parse(localStorage.getItem("cc_alerts")) || [];
            const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
            const siteObj = sites.find(s => s.id === siteId);
            alerts.unshift({
                id: "al-" + Math.floor(1000 + Math.random() * 9000),
                type: "Low Survival Rate",
                message: `Survival critical on ${siteObj ? siteObj.name : 'Site'} (${survival}% rate logged by ${officer})`,
                priority: "high",
                date: new Date().toISOString().split('T')[0],
                status: "unread"
            });
            localStorage.setItem("cc_alerts", JSON.stringify(alerts));
            updateAlertBadge();
        }
    }
    
    localStorage.setItem("cc_monitoring", JSON.stringify(monitoring));

    try {
        const baseUrl = await getApiBaseUrl();
        const response = await fetch(`${baseUrl}/api/monitoring`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(recordPayload)
        });

        if (response.ok) {
            const savedRecord = await response.json();
            const savedList = JSON.parse(localStorage.getItem("cc_monitoring")) || [];
            const savedIndex = savedList.findIndex(m => m.id === recordPayload.id);
            if (savedIndex !== -1) {
                savedList[savedIndex] = { ...savedList[savedIndex], ...savedRecord };
                localStorage.setItem("cc_monitoring", JSON.stringify(savedList));
            }
        }
    } catch (error) {
        console.warn('Monitoring backend sync failed:', error);
    }
    
    const modalEl = document.getElementById("modal-monitoring");
    const modalInstance = bootstrap.Modal.getInstance(modalEl);
    if (modalInstance) modalInstance.hide();
    
    renderMonitoringTable();
    
    // Auto-update dashboard metrics
    renderDashboardStats();
    renderDashboardCharts();
}

async function deleteMonitoring(id) {
    if (!confirm("Are you sure you want to delete this monitoring record?")) return;
    let monitoring = JSON.parse(localStorage.getItem("cc_monitoring")) || [];
    monitoring = monitoring.filter(m => m.id !== id);
    localStorage.setItem("cc_monitoring", JSON.stringify(monitoring));

    try {
        const baseUrl = await getApiBaseUrl();
        await fetch(`${baseUrl}/api/monitoring/${id}`, { method: 'DELETE' });
    } catch (error) {
        console.warn('Monitoring delete sync failed:', error);
    }

    renderMonitoringTable();
    
    renderDashboardStats();
    renderDashboardCharts();
}

// ==========================================
// MILESTONES MODULE (CRUD HANDLERS)
// ==========================================
function renderMilestonesTable() {
    const milestones = JSON.parse(localStorage.getItem("cc_milestones")) || [];
    const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
    const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
    const tbody = document.getElementById("milestones-table-body");
    if (!tbody) return;

    let html = '';
    if (milestones.length === 0) {
        html = `<tr><td colspan="10" class="text-center text-muted py-4">No milestones scheduled.</td></tr>`;
    } else {
        milestones.sort((a, b) => new Date(b.target || 0) - new Date(a.target || 0));

        if (currentUser?.role === 'field_officer') {
            html = `
                <tr>
                    <td colspan="10">
                        <div class="task-list-wrapper">
                            <div class="task-list-header">Your To-Do Tasks</div>
                            ${milestones.map(m => {
                                const proj = projects.find(p => p.id === m.projectId);
                                const site = sites.find(s => s.id === m.siteId);
                                const statusClass = m.status === 'completed' ? 'badge-completed' : (m.status === 'in_progress' ? 'badge-pending' : 'badge-pending');
                                const statusIcon = m.status === 'completed' ? 'bi-check-circle-fill text-success' : 'bi-circle text-muted';
                                const statusText = (m.status || 'pending').replace('_', ' ');
                                return `
                                    <div class="task-list-item">
                                        <div class="task-list-check"><i class="bi ${statusIcon}"></i></div>
                                        <div class="task-list-content">
                                            <div class="task-list-title">${m.name}</div>
                                            <div class="task-list-meta">
                                                <span>${proj ? proj.name : 'Unknown Project'}</span>
                                                <span>•</span>
                                                <span>${site ? site.name : 'Unknown Site'}</span>
                                                <span>•</span>
                                                <span>${m.duration || '1 week'}</span>
                                                <span>•</span>
                                                <span>${m.outputType || 'text'}</span>
                                            </div>
                                            <div class="task-list-details">
                                                <span>Due: ${formatDateDisplay(m.target)}</span>
                                                <span>•</span>
                                                <span>${m.remarks || 'No remarks added'}</span>
                                            </div>
                                        </div>
                                        <div class="task-list-status">
                                            <span class="badge ${statusClass} text-capitalize">${statusText}</span>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </td>
                </tr>
            `;
        } else {
            milestones.forEach(m => {
                const proj = projects.find(p => p.id === m.projectId);
                const site = sites.find(s => s.id === m.siteId);
                const projName = proj ? proj.name : 'Unknown';
                const siteName = site ? site.name : 'Unknown Site';
                const statusClass = m.status === 'completed' ? 'badge-completed' : (m.status === 'in_progress' ? 'badge-pending' : 'badge-pending');

                let actionButtons = '';
                if (currentUser.role === 'admin' || currentUser.role === 'manager') {
                    actionButtons = `
                        <button class="btn btn-sm btn-outline-success me-1" data-bs-toggle="modal" data-bs-target="#modal-milestone" onclick="prepareMilestoneModal('edit', '${m.id}')"><i class="bi bi-pencil"></i></button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteMilestone('${m.id}')"><i class="bi bi-trash"></i></button>
                    `;
                } else {
                    actionButtons = `<span class="badge bg-secondary">View Only</span>`;
                }

                html += `
                    <tr>
                        <td class="fw-semibold">${m.name}</td>
                        <td>${projName}</td>
                        <td>${siteName}</td>
                        <td>${m.duration || '1 week'}</td>
                        <td>${m.outputType || 'text'}</td>
                        <td>${formatDateDisplay(m.target)}</td>
                        <td>${m.completion ? formatDateDisplay(m.completion) : '<span class="text-muted">-</span>'}</td>
                        <td><span class="badge ${statusClass} text-capitalize">${m.status.replace('_', ' ')}</span></td>
                        <td>${m.remarks || '<span class="text-muted">-</span>'}</td>
                        <td class="text-end">${actionButtons}</td>
                    </tr>
                `;
            });
        }
    }

    tbody.innerHTML = html;
}

function prepareMilestoneModal(mode, id = null) {
    const title = document.getElementById("modal-milestone-title");
    const form = document.getElementById("form-milestone");
    form.reset();

    populateFormSelectors();

    if (mode === 'add') {
        title.textContent = "Schedule Project Milestone";
        document.getElementById("milestone-id").value = "";
    } else {
        title.textContent = "Edit Milestone Parameters";
        const milestones = JSON.parse(localStorage.getItem("cc_milestones")) || [];
        const m = milestones.find(item => item.id === id);
        if (m) {
            document.getElementById("milestone-id").value = m.id;
            document.getElementById("milestone-name").value = m.name;
            document.getElementById("milestone-project").value = m.projectId;
            document.getElementById("milestone-site").value = m.siteId || '';
            document.getElementById("milestone-duration").value = m.duration || '1 week';
            document.getElementById("milestone-output-type").value = m.outputType || 'text';
            document.getElementById("milestone-target").value = m.target;
            document.getElementById("milestone-completion").value = m.completion || '';
            document.getElementById("milestone-status").value = m.status;
            document.getElementById("milestone-remarks").value = m.remarks || '';
        }
    }
}

async function handleMilestoneSubmit(event) {
    event.preventDefault();
    const id = document.getElementById("milestone-id").value;
    const name = document.getElementById("milestone-name").value.trim();
    const projectId = document.getElementById("milestone-project").value;
    const siteId = document.getElementById("milestone-site").value;
    const duration = document.getElementById("milestone-duration").value;
    const outputType = document.getElementById("milestone-output-type").value;
    const target = document.getElementById("milestone-target").value;
    const completion = document.getElementById("milestone-completion").value;
    const status = document.getElementById("milestone-status").value;
    const remarks = document.getElementById("milestone-remarks").value.trim();

    const milestones = JSON.parse(localStorage.getItem("cc_milestones")) || [];
    const milestonePayload = { id: id || "ms-" + Math.floor(1000 + Math.random() * 9000), name, projectId, siteId, duration, outputType, target, completion, status, remarks };
    
    if (id) {
        const index = milestones.findIndex(m => m.id === id);
        if (index !== -1) {
            milestones[index] = { ...milestones[index], ...milestonePayload };
        }
    } else {
        milestones.push(milestonePayload);
    }
    
    localStorage.setItem("cc_milestones", JSON.stringify(milestones));

    try {
        const baseUrl = await getApiBaseUrl();
        await fetch(`${baseUrl}/api/milestones`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(milestonePayload)
        });
    } catch (error) {
        console.warn('Milestone backend sync failed:', error);
    }
    
    const modalEl = document.getElementById("modal-milestone");
    const modalInstance = bootstrap.Modal.getInstance(modalEl);
    if (modalInstance) modalInstance.hide();
    
    renderMilestonesTable();
}

async function deleteMilestone(id) {
    if (!confirm("Are you sure you want to delete this milestone?")) return;
    let milestones = JSON.parse(localStorage.getItem("cc_milestones")) || [];
    milestones = milestones.filter(m => m.id !== id);
    localStorage.setItem("cc_milestones", JSON.stringify(milestones));

    try {
        const baseUrl = await getApiBaseUrl();
        await fetch(`${baseUrl}/api/milestones/${id}`, { method: 'DELETE' });
    } catch (error) {
        console.warn('Milestone delete sync failed:', error);
    }

    renderMilestonesTable();
}

// ==========================================
// REPORT GENERATOR MODULE
// ==========================================
let activeReportType = "";
let activeReportScope = "";

function handleGenerateReport(event) {
    event.preventDefault();
    
    const repType = document.getElementById("report-type").value;
    const repScope = document.getElementById("report-project").value;
    const period = document.getElementById("report-period").value;
    
    activeReportType = repType;
    activeReportScope = repScope;
    
    const outputCard = document.getElementById("report-output-card");
    const outputTitle = document.getElementById("report-output-title");
    const previewContent = document.getElementById("report-preview-content");
    
    outputTitle.textContent = `${repType} Performance Audit Log [Scope: ${repScope.toUpperCase()}]`;
    
    // Simulate query report content
    let rawText = `========================================================\n`;
    rawText += `CO-CLIMATE ENTERPRISE ESG COMPLIANCE SYSTEMS\n`;
    rawText += `REPORT TYPE: ${repType.toUpperCase()} MONITORING REPORT\n`;
    rawText += `SCOPE: Project Reference [${repScope}] (Timeframe: Last ${period} Days)\n`;
    rawText += `GENERATED ON: ${new Date().toLocaleString()}\n`;
    rawText += `ISSUED BY: ${currentUser.name} (Role: ${formatRoleName(currentUser.role)})\n`;
    rawText += `========================================================\n\n`;

    if (repType === "Summary") {
        rawText += `DASHBOARD METRIC PERFORMANCE SCORECARDS:\n`;
        rawText += `--------------------------------------------------------\n`;
        const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
        const mons = JSON.parse(localStorage.getItem("cc_monitoring")) || [];
        
        let targetSites = sites;
        if (repScope !== 'all') targetSites = sites.filter(s => s.projectId === repScope);
        
        rawText += `Total Inspected Sites: ${targetSites.length}\n`;
        rawText += `Carbon Core Area Cover: ${targetSites.reduce((sum, s) => sum + Number(s.area), 0)} Acres\n`;
        
        let avgSurvival = 0;
        let logsCount = 0;
        targetSites.forEach(s => {
            const logs = mons.filter(m => m.siteId === s.id);
            if (logs.length > 0) {
                logs.sort((a,b) => new Date(b.date) - new Date(a.date));
                avgSurvival += Number(logs[0].survival);
                logsCount++;
            }
        });
        const finalRate = logsCount > 0 ? Math.round(avgSurvival / logsCount) : 85;
        rawText += `Average Flora Survival Rate: ${finalRate}%\n`;
        rawText += `Critical Warning Triggers: ${finalRate < 80 ? "LOW HEALTH WARN ACTIVE" : "GREEN ZONE HEALTHY"}\n`;
    } else if (repType === "Project") {
        const projects = JSON.parse(localStorage.getItem("cc_projects")) || [];
        rawText += `PROJECT REGISTRY ENTRIES:\n`;
        rawText += `--------------------------------------------------------\n`;
        projects.forEach(p => {
            if (repScope === 'all' || p.id === repScope) {
                rawText += `• ID: ${p.id} | Name: ${p.name}\n  Location: ${p.location} | Area: ${p.area} Acres | Status: ${p.status.toUpperCase()}\n`;
                rawText += `  Assigned Manager: ${p.manager}\n\n`;
            }
        });
    } else if (repType === "Monitoring") {
        const mons = JSON.parse(localStorage.getItem("cc_monitoring")) || [];
        const sites = JSON.parse(localStorage.getItem("cc_sites")) || [];
        rawText += `HISTORICAL FIELD MONITORING LOGS:\n`;
        rawText += `--------------------------------------------------------\n`;
        mons.forEach(m => {
            if (repScope === 'all' || m.projectId === repScope) {
                const siteObj = sites.find(s => s.id === m.siteId);
                rawText += `[${m.date}] Site: ${siteObj ? siteObj.name : 'Unknown'} | Auditor: ${m.officer}\n`;
                rawText += `  Trees Seeded: ${Number(m.trees).toLocaleString()} | Survival Rate: ${m.survival}%\n`;
                rawText += `  Remarks: "${m.remarks}"\n\n`;
            }
        });
    } else {
        const milestones = JSON.parse(localStorage.getItem("cc_milestones")) || [];
        rawText += `PROJECT MILESTONES TARGET TIMELINE:\n`;
        rawText += `--------------------------------------------------------\n`;
        milestones.forEach(m => {
            if (repScope === 'all' || m.projectId === repScope) {
                rawText += `• Milestone: ${m.name}\n  Target Date: ${m.target} | Finished: ${m.completion || 'PENDING'} | Status: ${m.status.toUpperCase()}\n`;
                rawText += `  Notes: ${m.remarks || 'None'}\n\n`;
            }
        });
    }

    rawText += `------------------ END OF SIMULATED AUDIT ------------------`;
    
    previewContent.textContent = rawText;
    outputCard.style.display = "block";
}

function triggerDownload(format) {
    alert(`Generating downloadable ${format.toUpperCase()} structure...\n\nYour file "${activeReportType}_Report_${activeReportScope}.${format}" is ready for download (Simulated Export).`);
}

// ==========================================
// ESG DOCUMENTS MANAGEMENT
// ==========================================
let uploadedFileBase64Sim = "";
let uploadedFileNameSim = "";
let uploadedFileSizeSim = "";

function handleEsgUpload(input) {
    const file = input.files[0];
    if (file) {
        uploadedFileNameSim = file.name;
        uploadedFileSizeSim = (file.size / (1024 * 1024)).toFixed(2) + " MB";
        
        // Setup default title input if empty
        const titleInput = document.getElementById("esg-doc-title");
        if (titleInput && !titleInput.value) {
            titleInput.value = file.name.split('.').slice(0, -1).join('.');
        }

        const reader = new FileReader();
        reader.onload = function(e) {
            uploadedFileBase64Sim = e.target.result;
        }
        reader.readAsDataURL(file);
    }
}

async function submitEsgDoc() {
    const titleVal = document.getElementById("esg-doc-title").value.trim();
    const catVal = document.getElementById("esg-doc-category").value;
    
    if (!titleVal) {
        alert("Please enter a document title.");
        return;
    }
    
    const docs = JSON.parse(localStorage.getItem("cc_docs")) || [];
    const newDoc = {
        id: "doc-" + Math.floor(1000 + Math.random() * 9000),
        name: uploadedFileNameSim || `${titleVal}.pdf`,
        size: uploadedFileSizeSim || "1.5 MB",
        date: new Date().toISOString().split('T')[0],
        category: catVal,
        fileData: uploadedFileBase64Sim || ""
    };

    docs.unshift(newDoc);
    localStorage.setItem("cc_docs", JSON.stringify(docs));

    try {
        const baseUrl = await getApiBaseUrl();
        await fetch(`${baseUrl}/api/docs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newDoc)
        });
    } catch (error) {
        console.warn('Document backend sync failed:', error);
    }
    
    document.getElementById("esg-doc-title").value = "";
    document.getElementById("esg-file-input").value = "";
    uploadedFileNameSim = "";
    uploadedFileSizeSim = "";
    uploadedFileBase64Sim = "";

    alert("Document uploaded and archived in ESG Compliance records.");
    renderEsgArchive();
}

function renderEsgArchive() {
    const docs = JSON.parse(localStorage.getItem("cc_docs")) || [];
    const listContainer = document.getElementById("esg-archive-list");
    if (!listContainer) return;
    
    let html = '';
    if (docs.length === 0) {
        html = `<div class="text-center text-muted py-4">No documents stored in archive.</div>`;
    } else {
        docs.forEach(d => {
            let deleteBtn = '';
            if (currentUser.role === 'admin' || currentUser.role === 'manager') {
                deleteBtn = `
                    <button class="btn btn-sm btn-link text-danger" onclick="deleteEsgDoc('${d.id}')">
                        <i class="bi bi-trash"></i> Delete
                    </button>
                `;
            }

            html += `
                <div class="esg-doc-item">
                    <div class="esg-doc-info">
                        <div class="esg-doc-icon">
                            <i class="bi bi-file-earmark-pdf-fill"></i>
                        </div>
                        <div>
                            <div class="esg-doc-name">${d.name}</div>
                            <div class="esg-doc-meta">${d.category} | size: ${d.size} | Uploaded: ${formatDateDisplay(d.date)}</div>
                        </div>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <button class="btn btn-sm btn-outline-green" onclick="downloadEsgFile('${d.id}')">
                            <i class="bi bi-download"></i> Download
                        </button>
                        ${deleteBtn}
                    </div>
                </div>
            `;
        });
    }
    
    listContainer.innerHTML = html;
}

function downloadEsgFile(id) {
    const docs = JSON.parse(localStorage.getItem("cc_docs")) || [];
    const docObj = docs.find(d => d.id === id);
    if (docObj) {
        alert(`Downloading archived ESG document: "${docObj.name}"`);
    }
}

async function deleteEsgDoc(id) {
    if (!confirm("Are you sure you want to archive delete this ESG record?")) return;
    let docs = JSON.parse(localStorage.getItem("cc_docs")) || [];
    docs = docs.filter(d => d.id !== id);
    localStorage.setItem("cc_docs", JSON.stringify(docs));

    try {
        const baseUrl = await getApiBaseUrl();
        await fetch(`${baseUrl}/api/docs/${id}`, { method: 'DELETE' });
    } catch (error) {
        console.warn('Document delete sync failed:', error);
    }

    renderEsgArchive();
}

// ==========================================
// ALERTS WARNING CENTER
// ==========================================
function updateAlertBadge() {
    const alerts = JSON.parse(localStorage.getItem("cc_alerts")) || [];
    const unreadCount = alerts.filter(a => a.status === 'unread').length;
    const badge = document.getElementById("sidebar-alert-badge");
    if (badge) {
        badge.textContent = unreadCount;
        if (unreadCount === 0) badge.classList.add("d-none");
        else badge.classList.remove("d-none");
    }
}

function renderAlertsCenter() {
    const alerts = JSON.parse(localStorage.getItem("cc_alerts")) || [];
    const listContainer = document.getElementById("alerts-list-container");
    if (!listContainer) return;
    
    updateAlertBadge();
    
    let html = '';
    if (alerts.length === 0) {
        html = `<div class="text-center text-muted py-5"><i class="bi bi-shield-check text-success fs-1"></i><h6 class="mt-3">All systems operational. No warnings detected.</h6></div>`;
    } else {
        alerts.forEach(a => {
            const isHigh = a.priority === 'high';
            const alertClass = isHigh ? 'border-danger bg-light-danger' : 'border-warning';
            const icon = isHigh ? 'bi-exclamation-triangle-fill text-danger' : 'bi-info-circle-fill text-warning';
            const unreadTag = a.status === 'unread' ? '<span class="badge bg-primary ms-2">New</span>' : '';

            html += `
                <div class="card p-3 border-start border-4 ${alertClass}">
                    <div class="d-flex align-items-start justify-content-between">
                        <div class="d-flex gap-3">
                            <i class="bi ${icon} fs-4"></i>
                            <div>
                                <h6 class="mb-1 fw-bold text-dark">${a.type} ${unreadTag}</h6>
                                <p class="mb-0 text-muted" style="font-size:13px;">${a.message}</p>
                                <small class="text-muted mt-2 d-block" style="font-size:11px;">Triggered Date: ${formatDateDisplay(a.date)}</small>
                            </div>
                        </div>
                        <button class="btn btn-sm btn-link text-muted p-0" onclick="dismissAlert('${a.id}')">Dismiss</button>
                    </div>
                </div>
            `;
            
            // Auto mark as read when rendering alerts page
            a.status = 'read';
        });
        
        localStorage.setItem("cc_alerts", JSON.stringify(alerts));
        updateAlertBadge();
    }
    
    listContainer.innerHTML = html;
}

async function dismissAlert(id) {
    let alerts = JSON.parse(localStorage.getItem("cc_alerts")) || [];
    alerts = alerts.filter(a => a.id !== id);
    localStorage.setItem("cc_alerts", JSON.stringify(alerts));

    try {
        const baseUrl = await getApiBaseUrl();
        const alertPayload = alerts.find(a => a.id === id);
        if (alertPayload) {
            await fetch(`${baseUrl}/api/alerts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(alertPayload)
            });
        }
    } catch (error) {
        console.warn('Alert sync failed:', error);
    }

    renderAlertsCenter();
}

function clearAllAlerts() {
    localStorage.setItem("cc_alerts", JSON.stringify([]));
    renderAlertsCenter();
}

// ==========================================
// SETTINGS VIEWS POPULATOR & SAVING
// ==========================================
function populateSettingsView() {
    document.getElementById("settings-name").value = currentUser.name;
    document.getElementById("settings-email").value = currentUser.email;
    document.getElementById("settings-phone").value = currentUser.phone || "+91 90000 00000";
    document.getElementById("settings-department").value = currentUser.department || "Forestry Branch";
}

async function handleSaveProfile(event) {

    event.preventDefault();

    const newName = document.getElementById("settings-name").value.trim();
    const newPhone = document.getElementById("settings-phone").value.trim();

    try {

        const baseUrl = await getApiBaseUrl();

        const response = await fetch(`${baseUrl}/api/users/${currentUser.id}`, {

            method: "PUT",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                name: newName,
                phone: newPhone,
                avatar: newName.charAt(0).toUpperCase()

            })

        });

        const result = await response.json();

        if (!response.ok) {

            alert(result.message || "Unable to update profile");

            return;

        }

        currentUser = result.user;

        sessionStorage.setItem(
            "coclimate_user",
            JSON.stringify(currentUser)
        );

        document.getElementById("nav-username").textContent = currentUser.name;
        document.getElementById("nav-avatar").textContent = currentUser.avatar;

        alert("Profile updated successfully.");

    }

    catch (error) {

        console.error(error);

        alert("Server Error");

    }

}

function handleSavePassword(event) {
    event.preventDefault();
    const currPass = document.getElementById("settings-curr-pass").value;
    const newPass = document.getElementById("settings-new-pass").value;
    const confPass = document.getElementById("settings-confirm-pass").value;

    const users = JSON.parse(localStorage.getItem("coclimate_users")) || [];
    const userObj = users.find(u => u.id === currentUser.id);
    
    if (userObj.password !== currPass) {
        alert("The current password entered is incorrect.");
        return;
    }

    if (newPass.length < 6) {
        alert("New password must be at least 6 characters long.");
        return;
    }

    if (newPass !== confPass) {
        alert("Confirm password does not match the new password.");
        return;
    }

    // Save
    userObj.password = newPass;
    localStorage.setItem("coclimate_users", JSON.stringify(users));
    
    document.getElementById("settings-curr-pass").value = "";
    document.getElementById("settings-new-pass").value = "";
    document.getElementById("settings-confirm-pass").value = "";
    
    alert("Password updated successfully.");
}

function initializeTheme() {
    const savedTheme = localStorage.getItem('coclimate_theme') || 'light';
    setTheme(savedTheme, false);
}

function setTheme(theme, persist = true) {
    document.documentElement.setAttribute('data-theme', theme);

    if (persist) {
        localStorage.setItem('coclimate_theme', theme);
    }

    const radioButtons = document.querySelectorAll('input[name="theme-radio"]');
    radioButtons.forEach(radio => {
        radio.checked = radio.value === theme;
    });
}

// ==========================================
// ADMIN USER MANAGEMENT VIEW & ACTIONS
// ==========================================
function renderUsersConsole() {
    const users = JSON.parse(localStorage.getItem("coclimate_users")) || [];
    const tbody = document.getElementById("users-table-body");
    if (!tbody) return;
    
    let html = '';
    users.forEach(u => {
        const isSelf = u.id === currentUser.id;
        const statusClass = u.status === 'active' ? 'badge-active' : 'badge-attention';
        
        let actionBtnHtml = `<span class="badge bg-secondary">System Locked</span>`;
        if (!isSelf) {
            actionBtnHtml = `
                <button class="btn btn-sm btn-outline-success me-1" data-bs-toggle="modal" data-bs-target="#modal-user" onclick="prepareUserModal('edit', '${u.id}')"><i class="bi bi-pencil"></i></button>
                <button class="btn btn-sm btn-outline-danger" onclick="deleteUser('${u.id}')"><i class="bi bi-trash"></i></button>
            `;
        }

        html += `
            <tr>
                <td class="fw-semibold">
                    <div class="d-flex align-items-center gap-2">
                        <div class="user-avatar bg-success text-white" style="width:30px; height:30px; font-size:12px;">${u.avatar}</div>
                        <span>${u.name} ${isSelf ? '<small class="text-muted">(You)</small>' : ''}</span>
                    </div>
                </td>
                <td>${u.email}</td>
                <td>${u.phone || '-'}</td>
                <td><span class="text-capitalize fw-medium">${formatRoleName(u.role)}</span></td>
                <td>${u.department}</td>
                <td><span class="badge ${statusClass} text-capitalize">${u.status}</span></td>
                <td>${formatDateDisplay(u.createdDate)}</td>
                <td class="text-end">${actionBtnHtml}</td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
}

function prepareUserModal(mode, id = null) {
    const title = document.getElementById("modal-user-title");
    const form = document.getElementById("form-user");
    form.reset();
    
    const passInput = document.getElementById("user-mgt-pass");
    const passLabel = document.getElementById("user-mgt-pass-label");
    
    if (mode === 'add') {
        title.textContent = "Register Staff Member";
        document.getElementById("user-id").value = "";
        passInput.required = true;
        passInput.placeholder = "Enter initial password";
        passLabel.textContent = "Initial Password";
    } else {
        title.textContent = "Modify User Account Details";
        const users = JSON.parse(localStorage.getItem("coclimate_users")) || [];
        const u = users.find(item => item.id === id);
        if (u) {
            document.getElementById("user-id").value = u.id;
            document.getElementById("user-mgt-name").value = u.name;
            document.getElementById("user-mgt-email").value = u.email;
            document.getElementById("user-mgt-phone").value = u.phone || '';
            document.getElementById("user-mgt-role").value = u.role;
            document.getElementById("user-mgt-dept").value = u.department;
            document.getElementById("user-mgt-status").value = u.status;
            
            // For editing, let password field be optional to reset
            passInput.required = false;
            passInput.placeholder = "Leave blank to keep current";
            passLabel.textContent = "Reset Password (Optional)";
        }
    }
}

async function handleUserSubmit(event) {

    event.preventDefault();

    const id = document.getElementById("user-id").value;

    const data = {

        name: document.getElementById("user-mgt-name").value,

        email: document.getElementById("user-mgt-email").value,

        password: document.getElementById("user-mgt-pass").value,

        phone: document.getElementById("user-mgt-phone").value,

        role: document.getElementById("user-mgt-role").value,

        department: document.getElementById("user-mgt-dept").value,

        status: document.getElementById("user-mgt-status").value

    };

    const baseUrl = await getApiBaseUrl();

    let url = `${baseUrl}/api/users`;
    let method = "POST";

    if (id) {
        url = `${baseUrl}/api/users/${id}`;
        method = "PUT";
    }

    const response = await fetch(url, {

        method,

        headers: {

            "Content-Type": "application/json"

        },

        body: JSON.stringify(data)

    });

    const result = await response.json();

    if (!response.ok) {

        alert(result.message);

        return;

    }

    bootstrap.Modal.getInstance(document.getElementById("modal-user")).hide();

    renderUsersConsole();

}

function deleteUser(id) {
    if (id === currentUser.id) {
        alert("Action denied. You cannot delete your own session profile.");
        return;
    }
    if (!confirm("Are you sure you want to delete this staff user account from the system?")) return;
    
    let users = JSON.parse(localStorage.getItem("coclimate_users")) || [];
    users = users.filter(u => u.id !== id);
    localStorage.setItem("coclimate_users", JSON.stringify(users));
    
    renderUsersConsole();
}

// Log out handler
function handleLogout() {
    sessionStorage.removeItem("coclimate_token");
    sessionStorage.removeItem("coclimate_user");
    window.location.href = "login.html";
}
// ==========================================
// USER MANAGEMENT MODULE
// ==========================================

// Load all users
async function renderUsersConsole() {
    const tbody = document.getElementById("users-table-body");
    if (!tbody) return;

    try {
        const baseUrl = await getApiBaseUrl();
        const res = await fetch(`${baseUrl}/api/users`);

        const users = await res.json();

        let html = "";

        if (users.length === 0) {
            html = `
            <tr>
                <td colspan="8" class="text-center">
                    No Users Found
                </td>
            </tr>`;
        } else {

            users.forEach(user => {

                html += `
                <tr>

                    <td>${user.name}</td>

                    <td>${user.email}</td>

                    <td>${user.phone}</td>

                    <td>
                        <span class="badge bg-success">
                            ${user.role}
                        </span>
                    </td>

                    <td>${user.department}</td>

                    <td>
                        <span class="badge ${user.status=="active"?"bg-success":"bg-danger"}">
                            ${user.status}
                        </span>
                    </td>

                    <td>
                        ${new Date(user.createdAt).toLocaleDateString()}
                    </td>

                    <td>

                        <button
                        class="btn btn-warning btn-sm"
                        onclick="prepareUserModal('edit','${user._id}')">

                        Edit

                        </button>

                        <button
                        class="btn btn-danger btn-sm"
                        onclick="deleteUser('${user._id}')">

                        Delete

                        </button>

                    </td>

                </tr>
                `;
            });

        }

        tbody.innerHTML = html;

    } catch (err) {

        console.log(err);

    }

}
function prepareUserModal(mode,id=""){

document.getElementById("form-user").reset();

if(mode=="add"){

document.getElementById("modal-user-title").innerHTML="Create User";

document.getElementById("user-id").value="";

return;

}

loadUser(id);

}
async function loadUser(id){

const baseUrl=await getApiBaseUrl();

const res=await fetch(`${baseUrl}/api/users/${id}`);

const user=await res.json();

document.getElementById("modal-user-title").innerHTML="Edit User";

document.getElementById("user-id").value=user._id;

document.getElementById("user-mgt-name").value=user.name;

document.getElementById("user-mgt-email").value=user.email;

document.getElementById("user-mgt-phone").value=user.phone;

document.getElementById("user-mgt-role").value=user.role;

document.getElementById("user-mgt-dept").value=user.department;

document.getElementById("user-mgt-status").value=user.status;

}
async function handleUserSubmit(e){

e.preventDefault();

const id=document.getElementById("user-id").value;

const data={

name:document.getElementById("user-mgt-name").value,

email:document.getElementById("user-mgt-email").value,

password:document.getElementById("user-mgt-pass").value,

phone:document.getElementById("user-mgt-phone").value,

role:document.getElementById("user-mgt-role").value,

department:document.getElementById("user-mgt-dept").value,

status:document.getElementById("user-mgt-status").value

};

const baseUrl=await getApiBaseUrl();

let url=`${baseUrl}/api/users`;

let method="POST";

if(id){

url=`${baseUrl}/api/users/${id}`;

method="PUT";

}

await fetch(url,{

method,

headers:{

"Content-Type":"application/json"

},

body:JSON.stringify(data)

});

bootstrap.Modal.getInstance(document.getElementById("modal-user")).hide();

renderUsersConsole();

}
async function deleteUser(id){

if(!confirm("Delete User?")) return;

const baseUrl=await getApiBaseUrl();

await fetch(`${baseUrl}/api/users/${id}`,{

method:"DELETE"

});

renderUsersConsole();

}