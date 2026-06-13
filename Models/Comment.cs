namespace KutuphaneAPI.Models
{
    public class Comment
    {
        public int Id { get; set; }

        public int UserId { get; set; }

        public int BookId { get; set; }

        public required string CommentText { get; set; }
    }
}