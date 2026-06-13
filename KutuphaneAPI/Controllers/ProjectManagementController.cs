using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using System.IO;

namespace KutuphaneAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ProjectManagementController : ControllerBase
    {
        private static readonly string FilePath = Path.Combine(Directory.GetCurrentDirectory(), "project_management.json");

        // Veri Modelleri
        public class ProjectTask
        {
            public int Id { get; set; }
            public string Name { get; set; } = string.Empty;
            public string StartDate { get; set; } = string.Empty;
            public string EndDate { get; set; } = string.Empty;
            public int Duration { get; set; }
            public int Progress { get; set; }
            public string TeamMember { get; set; } = string.Empty;
            public List<int> Dependencies { get; set; } = new();
            public bool IsCritical { get; set; }
            public int SlackTime { get; set; }
        }

        public class TeamMember
        {
            public string Name { get; set; } = string.Empty;
            public string Role { get; set; } = string.Empty;
            public int Allocation { get; set; } // % olarak katılım oranı
            public decimal Rate { get; set; } // Günlük ücret (TL)
        }

        public class BudgetTransaction
        {
            public string Type { get; set; } = string.Empty; // "Income" veya "Expense"
            public string Description { get; set; } = string.Empty;
            public decimal Amount { get; set; }
            public string Date { get; set; } = string.Empty;
            public string Category { get; set; } = string.Empty;
        }

        public class ProjectData
        {
            public List<ProjectTask> Tasks { get; set; } = new();
            public List<TeamMember> Members { get; set; } = new();
            public List<BudgetTransaction> Budget { get; set; } = new();
        }

        // Verileri getiren veya tohumlayan yardımcı metot
        private ProjectData GetOrInitData()
        {
            if (!System.IO.File.Exists(FilePath))
            {
                var defaultData = new ProjectData
                {
                    Tasks = new List<ProjectTask>
                    {
                        new ProjectTask { Id = 1, Name = "Gereksinim Analizi ve Proje Tanımlama", StartDate = "2026-06-01", EndDate = "2026-06-03", Duration = 3, Progress = 100, TeamMember = "Ahmet Yılmaz", Dependencies = new(), IsCritical = true, SlackTime = 0 },
                        new ProjectTask { Id = 2, Name = "Veritabanı Modelleme (EF Core Migrations)", StartDate = "2026-06-04", EndDate = "2026-06-05", Duration = 2, Progress = 100, TeamMember = "Mehmet Demir", Dependencies = new() { 1 }, IsCritical = true, SlackTime = 0 },
                        new ProjectTask { Id = 3, Name = "Backend API Geliştirme (Controllers)", StartDate = "2026-06-06", EndDate = "2026-06-09", Duration = 4, Progress = 100, TeamMember = "Ahmet Yılmaz", Dependencies = new() { 2 }, IsCritical = true, SlackTime = 0 },
                        new ProjectTask { Id = 4, Name = "Frontend Arayüz Tasarımı (HTML & CSS)", StartDate = "2026-06-06", EndDate = "2026-06-07", Duration = 2, Progress = 100, TeamMember = "Elif Kaya", Dependencies = new() { 2 }, IsCritical = false, SlackTime = 2 },
                        new ProjectTask { Id = 5, Name = "Proje Yönetim Paneli Entegrasyonu (JS & Charts)", StartDate = "2026-06-10", EndDate = "2026-06-12", Duration = 3, Progress = 80, TeamMember = "Elif Kaya", Dependencies = new() { 3, 4 }, IsCritical = true, SlackTime = 0 },
                        new ProjectTask { Id = 6, Name = "Kitap Ekleme & Ödünç Verme Entegrasyonu", StartDate = "2026-06-10", EndDate = "2026-06-11", Duration = 2, Progress = 70, TeamMember = "Ahmet Yılmaz", Dependencies = new() { 3, 4 }, IsCritical = false, SlackTime = 1 },
                        new ProjectTask { Id = 7, Name = "Test ve Dağıtım (Deployment)", StartDate = "2026-06-13", EndDate = "2026-06-14", Duration = 2, Progress = 0, TeamMember = "Mehmet Demir", Dependencies = new() { 5, 6 }, IsCritical = true, SlackTime = 0 }
                    },
                    Members = new List<TeamMember>
                    {
                        new TeamMember { Name = "Ahmet Yılmaz", Role = "Proje Yöneticisi & Backend Geliştirici", Allocation = 100, Rate = 1500 },
                        new TeamMember { Name = "Elif Kaya", Role = "Frontend Geliştirici & UI Tasarımcı", Allocation = 100, Rate = 1200 },
                        new TeamMember { Name = "Mehmet Demir", Role = "Veritabanı Yöneticisi & QA", Allocation = 50, Rate = 1000 }
                    },
                    Budget = new List<BudgetTransaction>
                    {
                        new BudgetTransaction { Type = "Income", Description = "Üniversite Kütüphane Fonu (Sponsorluk)", Amount = 150000, Date = "2026-06-01", Category = "Fonlama" },
                        new BudgetTransaction { Type = "Income", Description = "İlk Sermaye / Kurucu Katkısı", Amount = 50000, Date = "2026-06-01", Category = "Yatırım" },
                        new BudgetTransaction { Type = "Expense", Description = "Geliştirici Maaşları (Haziran)", Amount = 65000, Date = "2026-06-05", Category = "Personel" },
                        new BudgetTransaction { Type = "Expense", Description = "PostgreSQL Cloud Database (Aylık)", Amount = 4200, Date = "2026-06-02", Category = "Altyapı" },
                        new BudgetTransaction { Type = "Expense", Description = "Hosting & SSL Lisansları (Vercel & Azure)", Amount = 3500, Date = "2026-06-03", Category = "Altyapı" },
                        new BudgetTransaction { Type = "Expense", Description = "UI/UX Tasarım Şablonları & Lisansları", Amount = 2800, Date = "2026-06-04", Category = "Tasarım Araçları" }
                    }
                };

                SaveData(defaultData);
                return defaultData;
            }

            try
            {
                var json = System.IO.File.ReadAllText(FilePath);
                return JsonSerializer.Deserialize<ProjectData>(json) ?? new ProjectData();
            }
            catch
            {
                return new ProjectData();
            }
        }

        private void SaveData(ProjectData data)
        {
            var options = new JsonSerializerOptions { WriteIndented = true };
            var json = JsonSerializer.Serialize(data, options);
            System.IO.File.WriteAllText(FilePath, json);
        }

        // ENDPOINTS

        [HttpGet("data")]
        public IActionResult GetAllData()
        {
            return Ok(GetOrInitData());
        }

        [HttpGet("tasks")]
        public IActionResult GetTasks()
        {
            return Ok(GetOrInitData().Tasks);
        }

        [HttpPut("tasks/{id}")]
        public IActionResult UpdateTaskProgress(int id, [FromBody] int progress)
        {
            if (progress < 0 || progress > 100)
                return BadRequest("Progress 0 ile 100 arasında olmalıdır.");

            var data = GetOrInitData();
            var task = data.Tasks.FirstOrDefault(t => t.Id == id);
            if (task == null)
                return NotFound("Görev bulunamadı.");

            task.Progress = progress;
            SaveData(data);
            return Ok(task);
        }

        [HttpGet("members")]
        public IActionResult GetMembers()
        {
            return Ok(GetOrInitData().Members);
        }

        [HttpGet("budget")]
        public IActionResult GetBudget()
        {
            return Ok(GetOrInitData().Budget);
        }

        [HttpPost("budget")]
        public IActionResult AddTransaction([FromBody] BudgetTransaction transaction)
        {
            if (string.IsNullOrWhiteSpace(transaction.Type) || string.IsNullOrWhiteSpace(transaction.Description) || transaction.Amount <= 0)
                return BadRequest("Geçersiz bütçe işlemi verisi.");

            var data = GetOrInitData();
            transaction.Date = DateTime.Now.ToString("yyyy-MM-dd");
            data.Budget.Add(transaction);
            SaveData(data);
            return Ok(transaction);
        }
    }
}
