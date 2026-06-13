using Microsoft.AspNetCore.Mvc;
using KutuphaneAPI.Models;
using KutuphaneAPI.Data; // Eğer hata verirse model kütüphanenizin adını kontrol edin (örn: KutuphaneAPI.Models)

namespace KutuphaneAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class BooksController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public BooksController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public IActionResult GetBooks()
        {
            return Ok(_context.Books.ToList());
        }
        [HttpGet("{id}")]
        public IActionResult GetBook(int id)
        {
            var book = _context.Books.Find(id);

            if (book == null)
                return NotFound();

            return Ok(book);
        }
        [HttpGet("search/{keyword}")]
        public IActionResult SearchBook(string keyword)
        {
            var books = _context.Books
                .Where(x =>
                    x.Title.Contains(keyword))
                .ToList();

            return Ok(books);
        }
        [HttpPut("return/{id}")]
        public IActionResult ReturnBook(int id)
        {
            var borrow = _context.Borrows.Find(id);

            if (borrow == null)
                return NotFound();

            borrow.ReturnDate = DateTime.Now;

            _context.SaveChanges();

            return Ok("Kitap iade edildi");
        }
        [HttpGet("late")]
        public IActionResult LateBooks()
        {
            var lateBooks = _context.Borrows
                .Where(x =>
                    x.ReturnDate == null &&
                    x.BorrowDate < DateTime.Now.AddDays(-15))
                .ToList();

            return Ok(lateBooks);
        }

        [HttpPost]
        public IActionResult AddBook(Book book)
        {
            _context.Books.Add(book);
            _context.SaveChanges();
            return Ok(book);
        }
    }
}