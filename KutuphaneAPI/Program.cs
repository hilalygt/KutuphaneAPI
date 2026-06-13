using KutuphaneAPI.Data;
using KutuphaneAPI.Models;
using Microsoft.EntityFrameworkCore;

namespace KutuphaneAPI
{
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // PostgreSQL Tarih Uyuþmazlýk Sorununu Kökten Çözen Ayar
            AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);

            // 1. SERVÝS TANIMLAMALARI (builder.Build öncesi)
            builder.Services.AddControllers();
            builder.Services.AddEndpointsApiExplorer();
            builder.Services.AddSwaggerGen();

            // CORS Politika Servis Kaydý
            builder.Services.AddCors(options =>
            {
                options.AddPolicy("AllowAll",
                    policy =>
                    {
                        policy.AllowAnyOrigin()
                              .AllowAnyHeader()
                              .AllowAnyMethod();
                    });
            });

            // Veritabaný Baðlantý Servis Kaydý
            builder.Services.AddDbContext<ApplicationDbContext>(options =>
                options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

            var app = builder.Build();

            // 2. MIDDLEWARE SIRALAMASI (builder.Build sonrasý)

            // CORS kesinlikle en üstte olmalý ki tarayýcý engeline takýlmayalým
            app.UseCors("AllowAll");

            // Statik dosyalarýn (wwwroot klasörünün) sunulmasýný saðlýyoruz
            app.UseDefaultFiles();
            app.UseStaticFiles();

            if (app.Environment.IsDevelopment())
            {
                app.UseSwagger();
                app.UseSwaggerUI();
            }

            // CRITICAL FIX: Yerel geliþtirme ortamýnda tarayýcýnýn istekleri 
            // engelleyen HTTPS zorunluluðunu (Redirection) kaldýrdýk.
            // app.UseHttpsRedirection(); 

            app.UseAuthorization();

            app.MapControllers();

            // Veritabaný Seed (Tohumlama) Ýþlemi
            using (var scope = app.Services.CreateScope())
            {
                var services = scope.ServiceProvider;
                try
                {
                    var context = services.GetRequiredService<ApplicationDbContext>();
                    // Veritabanýnýn oluþturulup migrations uygulandýðýndan emin oluyoruz
                    context.Database.Migrate();

                    // Kullanýcý ekleyelim
                    if (!context.Users.Any())
                    {
                        context.Users.AddRange(
                            new User { Username = "ahmet_yilmaz", Email = "ahmet@kutuphane.com", Password = "password123" },
                            new User { Username = "elif_kaya", Email = "elif@kutuphane.com", Password = "password123" },
                            new User { Username = "mehmet_demir", Email = "mehmet@kutuphane.com", Password = "password123" }
                        );
                        context.SaveChanges();
                    }

                    // Kitap ekleyelim
                    if (!context.Books.Any())
                    {
                        context.Books.AddRange(
                            new Book { Title = "Nutuk", Author = "Mustafa Kemal Atatürk", Category = "Tarih", PublishYear = 1927, ImageUrl = "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&q=80&w=400" },
                            new Book { Title = "Savaþ ve Barýþ", Author = "Lev Tolstoy", Category = "Klasik Edebiyat", PublishYear = 1869, ImageUrl = "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&q=80&w=400" },
                            new Book { Title = "Suç ve Ceza", Author = "Fyodor Dostoyevski", Category = "Klasik Edebiyat", PublishYear = 1866, ImageUrl = "https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&q=80&w=400" },
                            new Book { Title = "1984", Author = "George Orwell", Category = "Bilim Kurgu", PublishYear = 1949, ImageUrl = "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&q=80&w=400" }
                        );
                        context.SaveChanges();
                    }
                }
                catch (Exception ex)
                {
                    var logger = services.GetRequiredService<ILogger<Program>>();
                    logger.LogError(ex, "Veritabaný tohumlanýrken hata oluþtu.");
                }
            }

            app.Run();
        }
    }
}