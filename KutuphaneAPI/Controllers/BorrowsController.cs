using KutuphaneAPI.Data;
using KutuphaneAPI.Models;
using Microsoft.AspNetCore.Mvc;

namespace KutuphaneAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class BorrowsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public BorrowsController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public IActionResult GetBorrows()
        {
            return Ok(_context.Borrows.ToList());
        }

        [HttpPost]
        public IActionResult BorrowBook(Borrow borrow)
        {
            borrow.BorrowDate = DateTime.Now.ToUniversalTime();

            _context.Borrows.Add(borrow);

            _context.SaveChanges();

            return Ok(borrow);
        }
    }
}
