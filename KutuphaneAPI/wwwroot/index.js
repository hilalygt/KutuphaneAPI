document.addEventListener("DOMContentLoaded", () => {
    // State Variables
    let projectTasks = [];
    let projectMembers = [];
    let budgetTransactions = [];
    let libraryBooks = [];
    let libraryUsers = [];
    let libraryBorrows = [];
    let activeGanttView = "tasks"; // "tasks" veya "members"

    // Set Current Date in UI
    const today = new Date();
    const formattedDate = today.toLocaleDateString("tr-TR", {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    document.getElementById("current-date").textContent = formattedDate;
    document.getElementById("report-date").textContent = formattedDate;

    // Toast Notification helper
    function showToast(message, type = "success") {
        const toast = document.getElementById("toast");
        toast.textContent = message;
        toast.className = `toast show ${type}`;
        
        if (type === "success") {
            toast.style.borderLeftColor = "var(--color-emerald)";
        } else if (type === "error") {
            toast.style.borderLeftColor = "var(--color-danger)";
        } else {
            toast.style.borderLeftColor = "var(--color-warning)";
        }

        setTimeout(() => {
            toast.className = "toast hidden";
        }, 3000);
    }

    // --- TAB SWITCHING ---
    const navItems = document.querySelectorAll(".nav-item");
    const tabContents = document.querySelectorAll(".tab-content");
    const pageTitle = document.getElementById("page-title");
    const pageSubtitle = document.getElementById("page-subtitle");

    const tabMeta = {
        overview: { title: "Genel Durum", subtitle: "Projenin genel ilerlemesi ve kavramsal detayları" },
        gantt: { title: "Gantt Şeması", subtitle: "Zaman çizelgesi ve görev bağımlılıkları" },
        reports: { title: "Raporlar", subtitle: "Yazdırılabilir görev, ekip ve bütçe raporları" },
        budget: { title: "Bütçe ve Finans", subtitle: "Giderler, gelirler ve proje bilançosu" },
        library: { title: "Kütüphane İşlemleri", subtitle: "Canlı veritabanı bağlantılı kitap ekleme ve ödünç verme işlemleri" }
    };

    navItems.forEach(item => {
        item.addEventListener("click", () => {
            const targetTab = item.getAttribute("data-tab");

            // Update Nav Classes
            navItems.forEach(i => i.classList.remove("active"));
            item.classList.add("active");

            // Update Tab Content Classes
            tabContents.forEach(content => content.classList.remove("active"));
            document.getElementById(`tab-${targetTab}`).classList.add("active");

            // Update Header Title/Subtitle
            if (tabMeta[targetTab]) {
                pageTitle.textContent = tabMeta[targetTab].title;
                pageSubtitle.textContent = tabMeta[targetTab].subtitle;
            }

            // Reload Data when entering specific tabs
            if (targetTab === "library") {
                loadLibraryData();
            } else {
                loadProjectData();
            }
        });
    });

    // --- API CALLS & DATA RETRIEVAL ---

    // Load Project Management Data
    function loadProjectData() {
        fetch("/api/ProjectManagement/data")
            .then(res => {
                if (!res.ok) throw new Error("Veri yüklenemedi");
                return res.json();
            })
            .then(data => {
                projectTasks = data.tasks || [];
                projectMembers = data.members || [];
                budgetTransactions = data.budget || [];

                calculateProjectMetrics();
                renderOverviewTasks();
                renderGanttChart();
                renderReports();
                renderBudget();
            })
            .catch(err => {
                console.error("Proje verisi yükleme hatası:", err);
                showToast("Proje verileri yüklenirken hata oluştu.", "error");
            });
    }

    // Load Library Data
    function loadLibraryData() {
        // Fetch Books, Users and Borrows in parallel
        Promise.all([
            fetch("/api/Books").then(res => res.json()),
            fetch("/api/Users").then(res => res.json()),
            fetch("/api/Borrows").then(res => res.json())
        ])
        .then(([books, users, borrows]) => {
            libraryBooks = books || [];
            libraryUsers = users || [];
            libraryBorrows = borrows || [];

            updateLibraryUI();
        })
        .catch(err => {
            console.error("Kütüphane verisi yükleme hatası:", err);
            showToast("Kütüphane verileri yüklenirken hata oluştu.", "error");
        });
    }

    // --- CALCULATE AND RENDER DASHBOARD METRICS ---
    function calculateProjectMetrics() {
        // 1. Completion Progress (Weighted by Duration)
        let totalDuration = 0;
        let weightedProgressSum = 0;
        
        projectTasks.forEach(task => {
            totalDuration += task.duration;
            weightedProgressSum += (task.duration * task.progress);
        });

        const overallProgress = totalDuration > 0 ? Math.round(weightedProgressSum / totalDuration) : 0;
        const remainingProgress = 100 - overallProgress;

        // Update UI
        document.getElementById("overall-progress-text").textContent = `%${overallProgress} Tamamlandı (${remainingProgress}% Kalan)`;
        document.getElementById("overall-progress-bar").style.width = `${overallProgress}%`;

        // 2. Budget status
        let totalIncome = 0;
        let totalExpense = 0;

        budgetTransactions.forEach(t => {
            if (t.type === "Income") {
                totalIncome += t.amount;
            } else {
                totalExpense += t.amount;
            }
        });

        const netBudget = totalIncome - totalExpense;
        const netBudgetTextEl = document.getElementById("net-budget-text");
        netBudgetTextEl.textContent = formatCurrency(netBudget);
        
        if (netBudget < 0) {
            netBudgetTextEl.className = "metric-value text-danger";
        } else {
            netBudgetTextEl.className = "metric-value text-emerald";
        }

        document.getElementById("budget-summary-sub").textContent = 
            `${formatCurrency(totalIncome)} Gelir / ${formatCurrency(totalExpense)} Gider`;
    }

    // Render tasks table in overview
    function renderOverviewTasks() {
        const container = document.getElementById("overview-tasks-list");
        container.innerHTML = "";

        document.getElementById("tasks-summary-count").textContent = `${projectTasks.length} Görev`;

        projectTasks.forEach(task => {
            const statusClass = task.progress === 100 ? "badge-emerald" : (task.progress > 0 ? "badge-warning" : "badge-slate");
            const statusText = task.progress === 100 ? "Tamamlandı" : (task.progress > 0 ? "Devam Ediyor" : "Başlanmadı");
            const criticalBadge = task.isCritical 
                ? `<span class="badge badge-danger"><i class="fa-solid fa-triangle-exclamation"></i> Kritik Yol</span>` 
                : `<span class="badge badge-slate">Bolluk: ${task.slackTime}g</span>`;

            const row = document.createElement("tr");
            row.innerHTML = `
                <td><strong>#${task.id}</strong></td>
                <td>${task.name}</td>
                <td><i class="fa-regular fa-user text-muted"></i> ${task.teamMember}</td>
                <td>${formatDate(task.startDate)} - ${formatDate(task.endDate)}</td>
                <td>${task.duration} Gün</td>
                <td>
                    <div class="table-progress">
                        <span>%${task.progress}</span>
                        <div class="progress-bar-bg">
                            <div class="progress-bar-fill" style="width: ${task.progress}%; background-color: ${task.isCritical ? 'var(--color-primary)' : 'var(--color-indigo)'}"></div>
                        </div>
                        <input type="range" class="task-progress-slider no-print" min="0" max="100" value="${task.progress}" data-id="${task.id}" title="İlerlemeyi Güncelle">
                    </div>
                </td>
                <td><span class="badge ${statusClass}">${statusText}</span></td>
                <td>${criticalBadge}</td>
            `;
            container.appendChild(row);
        });

        // Add event listeners to sliders
        document.querySelectorAll(".task-progress-slider").forEach(slider => {
            slider.addEventListener("change", (e) => {
                const taskId = parseInt(e.target.getAttribute("data-id"));
                const newProgress = parseInt(e.target.value);
                updateTaskProgress(taskId, newProgress);
            });
        });
    }

    // Update Task Progress via API
    function updateTaskProgress(id, progress) {
        fetch(`/api/ProjectManagement/tasks/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(progress)
        })
        .then(res => {
            if (!res.ok) throw new Error("Güncellenemedi");
            return res.json();
        })
        .then(updatedTask => {
            showToast(`Görev #${id} ilerlemesi %${progress} olarak güncellendi.`, "success");
            loadProjectData(); // Refresh metrics and views
        })
        .catch(err => {
            console.error("Görev güncelleme hatası:", err);
            showToast("Görev ilerlemesi güncellenemedi.", "error");
        });
    }

    // --- GANTT CHART RENDERER ---
    document.getElementById("btn-gantt-tasks").addEventListener("click", () => {
        activeGanttView = "tasks";
        document.getElementById("btn-gantt-tasks").className = "btn btn-primary active";
        document.getElementById("btn-gantt-members").className = "btn btn-secondary";
        renderGanttChart();
    });

    document.getElementById("btn-gantt-members").addEventListener("click", () => {
        activeGanttView = "members";
        document.getElementById("btn-gantt-tasks").className = "btn btn-secondary";
        document.getElementById("btn-gantt-members").className = "btn btn-primary active";
        renderGanttChart();
    });

    function renderGanttChart() {
        const renderContainer = document.getElementById("gantt-chart-render");
        renderContainer.innerHTML = "";

        // Gantt Header (Day 1 to 14)
        const headerRow = document.createElement("div");
        headerRow.className = "gantt-header-row";
        headerRow.innerHTML = `<div class="gantt-label-col">${activeGanttView === "tasks" ? "Görev Adı" : "Ekip Üyesi"}</div>`;
        for (let d = 1; d <= 14; d++) {
            headerRow.innerHTML += `<div class="gantt-day-col">Gün ${d}</div>`;
        }
        renderContainer.appendChild(headerRow);

        // Project Start Day anchor
        const projectStart = new Date("2026-06-01");

        function getDayIndex(dateStr) {
            const date = new Date(dateStr);
            const diffTime = Math.abs(date - projectStart);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            return diffDays; // 0-indexed day index
        }

        if (activeGanttView === "tasks") {
            // Render rows by Tasks
            projectTasks.forEach(task => {
                const taskRow = document.createElement("div");
                taskRow.className = "gantt-task-row";
                
                // Label
                taskRow.innerHTML = `<div class="gantt-task-name">${task.name}</div>`;
                
                // Timeline Cells
                const cellsContainer = document.createElement("div");
                cellsContainer.className = "gantt-timeline-cells";

                // Standard background cells
                for (let c = 1; c <= 14; c++) {
                    cellsContainer.innerHTML += `<div class="gantt-grid-cell"></div>`;
                }

                // Gantt Bar
                const startDay = getDayIndex(task.startDate); // e.g. Day 1 starts at index 0
                const duration = task.duration;

                const barWrapper = document.createElement("div");
                let barTypeClass = task.isCritical ? "critical" : "normal";
                if (task.progress === 100) barTypeClass = "completed";
                
                barWrapper.className = `gantt-bar-wrapper ${barTypeClass}`;
                
                // Calculate grid column positioning (1-indexed CSS grid columns)
                // Col 1 is day index + 1
                const startCol = startDay;
                const endCol = startCol + duration;
                
                // Style positions
                const cellPercentWidth = 100 / 14;
                barWrapper.style.left = `${(startCol - 1) * cellPercentWidth}%`;
                barWrapper.style.width = `${duration * cellPercentWidth}%`;

                barWrapper.innerHTML = `
                    <div class="gantt-bar-fill" style="width: ${task.progress}%"></div>
                    <div class="gantt-bar-content">
                        <i class="fa-regular fa-clock"></i>
                        <span>${task.teamMember} (${task.duration}g - %${task.progress})</span>
                    </div>
                `;

                cellsContainer.appendChild(barWrapper);
                taskRow.appendChild(cellsContainer);
                renderContainer.appendChild(taskRow);
            });
        } else {
            // Render rows by Team Members
            // Group tasks by team member
            const memberTasks = {};
            projectMembers.forEach(m => {
                memberTasks[m.name] = [];
            });

            projectTasks.forEach(task => {
                if (memberTasks[task.teamMember]) {
                    memberTasks[task.teamMember].push(task);
                }
            });

            projectMembers.forEach(member => {
                const memberRow = document.createElement("div");
                memberRow.className = "gantt-task-row";
                memberRow.style.height = "auto";
                memberRow.style.minHeight = "65px";

                memberRow.innerHTML = `
                    <div class="gantt-task-name" style="flex-direction:column; align-items:flex-start; justify-content:center; padding:10px 14px;">
                        <strong>${member.name}</strong>
                        <span style="font-size:10px; color:var(--text-muted);">${member.role}</span>
                    </div>
                `;

                const cellsContainer = document.createElement("div");
                cellsContainer.className = "gantt-timeline-cells";
                cellsContainer.style.height = "100%";
                cellsContainer.style.minHeight = "60px";

                // Background cells
                for (let c = 1; c <= 14; c++) {
                    cellsContainer.innerHTML += `<div class="gantt-grid-cell"></div>`;
                }

                // Render all bars for this member in the same row but stacked if they overlap, 
                // or just standard absolute bars
                const tasks = memberTasks[member.name] || [];
                tasks.forEach((task, idx) => {
                    const startDay = getDayIndex(task.startDate);
                    const duration = task.duration;

                    const barWrapper = document.createElement("div");
                    let barTypeClass = task.isCritical ? "critical" : "normal";
                    if (task.progress === 100) barTypeClass = "completed";

                    barWrapper.className = `gantt-bar-wrapper ${barTypeClass}`;
                    
                    const startCol = startDay;
                    const cellPercentWidth = 100 / 14;
                    barWrapper.style.left = `${(startCol - 1) * cellPercentWidth}%`;
                    barWrapper.style.width = `${duration * cellPercentWidth}%`;
                    
                    // If multiple tasks, shift vertical alignment
                    if (tasks.length > 1) {
                        barWrapper.style.height = "22px";
                        barWrapper.style.top = `${6 + (idx * 26)}px`;
                        memberRow.style.height = `${45 + (tasks.length * 26)}px`;
                    } else {
                        barWrapper.style.top = "15px";
                    }

                    barWrapper.innerHTML = `
                        <div class="gantt-bar-fill" style="width: ${task.progress}%"></div>
                        <div class="gantt-bar-content" style="font-size:9px;">
                            <span>${task.name.substring(0, 22)}... (%${task.progress})</span>
                        </div>
                    `;

                    cellsContainer.appendChild(barWrapper);
                });

                memberRow.appendChild(cellsContainer);
                renderContainer.appendChild(memberRow);
            });
        }
    }

    // --- REPORTS RENDERER ---
    function renderReports() {
        // 1. Tasks Report
        const reportTasksBody = document.getElementById("report-tasks-body");
        reportTasksBody.innerHTML = "";
        projectTasks.forEach(task => {
            const isCriticalText = task.isCritical ? "Evet (Kritik)" : "Hayır";
            const row = document.createElement("tr");
            row.innerHTML = `
                <td><strong>${task.name}</strong></td>
                <td>${task.teamMember}</td>
                <td>${task.duration} Gün</td>
                <td>%${task.progress}</td>
                <td>${isCriticalText}</td>
                <td>${task.slackTime} Gün</td>
            `;
            reportTasksBody.appendChild(row);
        });

        // 2. Members Report
        const reportMembersBody = document.getElementById("report-members-body");
        reportMembersBody.innerHTML = "";
        
        // Count tasks per member
        const taskCounts = {};
        projectTasks.forEach(t => {
            taskCounts[t.teamMember] = (taskCounts[t.teamMember] || 0) + 1;
        });

        projectMembers.forEach(m => {
            const row = document.createElement("tr");
            row.innerHTML = `
                <td><strong>${m.name}</strong></td>
                <td>${m.role}</td>
                <td>%${m.allocation}</td>
                <td>${formatCurrency(m.rate)}</td>
                <td>${taskCounts[m.name] || 0} Görev</td>
            `;
            reportMembersBody.appendChild(row);
        });

        // 3. Finance Report
        const reportBudgetBody = document.getElementById("report-budget-body");
        reportBudgetBody.innerHTML = "";

        let totalIncome = 0;
        let totalExpense = 0;

        budgetTransactions.forEach(t => {
            const typeText = t.type === "Income" ? "Gelir" : "Gider";
            const amtClass = t.type === "Income" ? "text-emerald" : "text-danger";
            const row = document.createElement("tr");
            row.innerHTML = `
                <td>${t.description}</td>
                <td>${t.category}</td>
                <td>${typeText}</td>
                <td>${formatDate(t.date)}</td>
                <td class="${amtClass}"><strong>${formatCurrency(t.amount)}</strong></td>
            `;
            reportBudgetBody.appendChild(row);

            if (t.type === "Income") totalIncome += t.amount;
            else totalExpense += t.amount;
        });

        document.getElementById("report-total-income").textContent = formatCurrency(totalIncome);
        document.getElementById("report-total-expense").textContent = formatCurrency(totalExpense);
        
        const netBudget = totalIncome - totalExpense;
        const reportNetBudgetEl = document.getElementById("report-net-budget");
        reportNetBudgetEl.textContent = formatCurrency(netBudget);
        reportNetBudgetEl.className = netBudget < 0 ? "text-danger" : "text-emerald";
    }

    // --- BUDGET LEDGER RENDERER ---
    function renderBudget() {
        document.getElementById("budget-item-count").textContent = `${budgetTransactions.length} İşlem`;
        
        const container = document.getElementById("budget-list-body");
        container.innerHTML = "";

        let totalIncome = 0;
        let totalExpense = 0;

        budgetTransactions.forEach(t => {
            const isIncome = t.type === "Income";
            const typeBadge = isIncome 
                ? `<span class="badge badge-emerald"><i class="fa-solid fa-arrow-trend-up"></i> Gelir</span>`
                : `<span class="badge badge-danger"><i class="fa-solid fa-arrow-trend-down"></i> Gider</span>`;
            const amountClass = isIncome ? "text-emerald" : "text-danger";
            const amountPrefix = isIncome ? "+" : "-";

            const row = document.createElement("tr");
            row.innerHTML = `
                <td><strong>${t.description}</strong></td>
                <td><span class="badge badge-slate">${t.category}</span></td>
                <td>${formatDate(t.date)}</td>
                <td>${typeBadge}</td>
                <td class="${amountClass}"><strong>${amountPrefix} ${formatCurrency(t.amount)}</strong></td>
            `;
            container.appendChild(row);

            if (isIncome) totalIncome += t.amount;
            else totalExpense += t.amount;
        });

        const netBudget = totalIncome - totalExpense;

        // Update summaries
        document.getElementById("budget-sum-income").textContent = formatCurrency(totalIncome);
        document.getElementById("budget-sum-expense").textContent = formatCurrency(totalExpense);
        
        const netEl = document.getElementById("budget-sum-net");
        netEl.textContent = formatCurrency(netBudget);
        netEl.className = netBudget < 0 ? "text-danger" : "text-emerald";
    }

    // Handle Budget Transaction Submission
    document.getElementById("form-add-transaction").addEventListener("submit", (e) => {
        e.preventDefault();

        const description = document.getElementById("tx-description").value;
        const type = document.getElementById("tx-type").value;
        const category = document.getElementById("tx-category").value;
        const amount = parseFloat(document.getElementById("tx-amount").value);

        if (!description || !type || !category || isNaN(amount)) {
            showToast("Lütfen tüm alanları doldurun.", "error");
            return;
        }

        const newTransaction = { description, type, category, amount };

        fetch("/api/ProjectManagement/budget", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newTransaction)
        })
        .then(res => {
            if (!res.ok) throw new Error("İşlem eklenemedi");
            return res.json();
        })
        .then(data => {
            showToast("Bütçe işlemi başarıyla eklendi.", "success");
            document.getElementById("form-add-transaction").reset();
            loadProjectData(); // Refresh budget & general status
        })
        .catch(err => {
            console.error("Bütçe ekleme hatası:", err);
            showToast("Bütçe işlemi kaydedilirken hata oluştu.", "error");
        });
    });

    // --- LIBRARY OPERATIONS MANAGEMENT ---
    function updateLibraryUI() {
        // 1. Set books & borrows count badges
        document.getElementById("books-count-badge").textContent = `${libraryBooks.length} Kitap`;
        document.getElementById("total-books-text").textContent = libraryBooks.length;
        
        // Find how many books are currently borrowed
        const activeBorrows = libraryBorrows.filter(b => b.returnDate === null || b.returnDate === undefined);
        document.getElementById("active-borrows-sub").textContent = `${activeBorrows.length} adet aktif ödünçte`;
        document.getElementById("borrows-count-badge").textContent = `${libraryBorrows.length} İşlem`;

        // 2. Populate Dropdown Selects for borrowing
        const userSelect = document.getElementById("borrow-user");
        userSelect.innerHTML = `<option value="">-- Üye Seçin --</option>`;
        libraryUsers.forEach(user => {
            userSelect.innerHTML += `<option value="${user.id}">${user.username} (${user.email})</option>`;
        });

        // Filter books that are NOT currently borrowed for the select dropdown
        const borrowedBookIds = activeBorrows.map(b => b.bookId);
        const bookSelect = document.getElementById("borrow-book");
        bookSelect.innerHTML = `<option value="">-- Kitap Seçin --</option>`;
        libraryBooks.forEach(book => {
            const isBorrowed = borrowedBookIds.includes(book.id);
            if (!isBorrowed) {
                bookSelect.innerHTML += `<option value="${book.id}">${book.title} - ${book.author}</option>`;
            }
        });

        // 3. Render Books Grid
        const booksGrid = document.getElementById("books-grid");
        booksGrid.innerHTML = "";

        if (libraryBooks.length === 0) {
            booksGrid.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding: 40px; color:var(--text-muted);">Veritabanında kayıtlı kitap bulunamadı.</div>`;
        }

        libraryBooks.forEach(book => {
            const isBorrowed = borrowedBookIds.includes(book.id);
            const statusBadge = isBorrowed 
                ? `<span class="badge badge-warning">Ödünçte</span>`
                : `<span class="badge badge-emerald">Mevcut</span>`;
            
            // Image handling (unsplash default if url empty)
            const imgUrl = book.imageUrl || "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&q=80&w=400";

            const bookCard = document.createElement("div");
            bookCard.className = "book-card";
            bookCard.innerHTML = `
                <div class="book-cover">
                    <img src="${imgUrl}" alt="${book.title}" onerror="this.onerror=null; this.parentNode.innerHTML='<i class=\\'fa-solid fa-book-open book-cover-placeholder\\'></i>';">
                </div>
                <div class="book-info">
                    <span class="book-tag">${book.category}</span>
                    <h4>${book.title}</h4>
                    <p>Yazar: ${book.author}</p>
                </div>
                <div class="book-footer">
                    <span>Yayın: ${book.publishYear}</span>
                    ${statusBadge}
                </div>
            `;
            booksGrid.appendChild(bookCard);
        });

        // 4. Render Borrows History
        const borrowsHistoryBody = document.getElementById("borrows-history-body");
        borrowsHistoryBody.innerHTML = "";

        // Sort borrows by borrowDate descending
        const sortedBorrows = [...libraryBorrows].sort((a, b) => new Date(b.borrowDate) - new Date(a.borrowDate));

        sortedBorrows.forEach(borrow => {
            const user = libraryUsers.find(u => u.id === borrow.userId) || { username: `Üye #${borrow.userId}` };
            const book = libraryBooks.find(b => b.id === borrow.bookId) || { title: `Kitap #${borrow.bookId}` };
            
            const isReturned = borrow.returnDate !== null && borrow.returnDate !== undefined;
            const statusBadge = isReturned
                ? `<span class="badge badge-emerald">İade Edildi</span>`
                : `<span class="badge badge-warning">Ödünç Verildi</span>`;
            
            const returnDateText = isReturned ? formatDate(borrow.returnDate) : "--/--/----";
            
            const actionButton = isReturned
                ? `<button class="btn btn-secondary btn-sm" disabled><i class="fa-solid fa-check"></i> Tamamlandı</button>`
                : `<button class="btn btn-warning btn-sm return-btn" data-borrow-id="${borrow.id}"><i class="fa-solid fa-rotate-left"></i> İade Al</button>`;

            const row = document.createElement("tr");
            row.innerHTML = `
                <td><strong>#${borrow.id}</strong></td>
                <td><i class="fa-regular fa-user text-muted"></i> ${user.username}</td>
                <td><strong>${book.title}</strong><br><span style="font-size:10px; color:var(--text-muted);">${book.author || ""}</span></td>
                <td>${formatDate(borrow.borrowDate)}</td>
                <td>${returnDateText}</td>
                <td>${statusBadge}</td>
                <td>${actionButton}</td>
            `;
            borrowsHistoryBody.appendChild(row);
        });

        // Add Event Listeners for Return Buttons
        document.querySelectorAll(".return-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                // Handle search up parent for correct data attribute if icon clicked
                const btnEl = e.target.closest(".return-btn");
                const borrowId = btnEl.getAttribute("data-borrow-id");
                returnBook(borrowId);
            });
        });
    }

    // Add Book Form Handler
    document.getElementById("form-add-book").addEventListener("submit", (e) => {
        e.preventDefault();

        const title = document.getElementById("book-title").value;
        const author = document.getElementById("book-author").value;
        const category = document.getElementById("book-category").value;
        const publishYear = parseInt(document.getElementById("book-year").value);
        const imageUrl = document.getElementById("book-image").value || null;

        if (!title || !author || !category || isNaN(publishYear)) {
            showToast("Lütfen gerekli alanları doldurun.", "error");
            return;
        }

        const newBook = { title, author, category, publishYear, imageUrl };

        fetch("/api/Books", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newBook)
        })
        .then(res => {
            if (!res.ok) throw new Error("Kitap eklenemedi");
            return res.json();
        })
        .then(data => {
            showToast(`"${title}" kitabı veritabanına başarıyla eklendi!`, "success");
            document.getElementById("form-add-book").reset();
            loadLibraryData(); // Reload library UI
        })
        .catch(err => {
            console.error("Kitap ekleme hatası:", err);
            showToast("Kitap kaydedilirken bir hata oluştu.", "error");
        });
    });

    // Borrow Book Form Handler
    document.getElementById("form-borrow-book").addEventListener("submit", (e) => {
        e.preventDefault();

        const userId = parseInt(document.getElementById("borrow-user").value);
        const bookId = parseInt(document.getElementById("borrow-book").value);

        if (isNaN(userId) || isNaN(bookId)) {
            showToast("Lütfen geçerli bir üye ve kitap seçin.", "error");
            return;
        }

        const borrowPayload = { userId, bookId };

        fetch("/api/Borrows", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(borrowPayload)
        })
        .then(res => {
            if (!res.ok) throw new Error("Ödünç işlemi yapılamadı");
            return res.json();
        })
        .then(data => {
            showToast("Kitap başarıyla ödünç verildi!", "success");
            document.getElementById("form-borrow-book").reset();
            loadLibraryData(); // Reload library UI
        })
        .catch(err => {
            console.error("Ödünç verme hatası:", err);
            showToast("Ödünç alma işlemi gerçekleştirilirken hata oluştu.", "error");
        });
    });

    // Return Borrowed Book
    function returnBook(borrowId) {
        fetch(`/api/Books/return/${borrowId}`, {
            method: "PUT"
        })
        .then(res => {
            if (!res.ok) throw new Error("Kitap iade edilemedi");
            return res.text();
        })
        .then(msg => {
            showToast("Kitap başarıyla iade alındı.", "success");
            loadLibraryData(); // Reload library UI
        })
        .catch(err => {
            console.error("İade hatası:", err);
            showToast("İade alma işlemi sırasında hata oluştu.", "error");
        });
    }

    // --- HELPERS ---

    // Format currency to Turkish Lira format
    function formatCurrency(amount) {
        return new Intl.NumberFormat("tr-TR", {
            style: "currency",
            currency: "TRY"
        }).format(amount);
    }

    // Format date string to DD.MM.YYYY
    function formatDate(dateStr) {
        if (!dateStr) return "";
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return dateStr;
        
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        
        return `${day}.${month}.${year}`;
    }

    // Initial load
    loadProjectData();
});
