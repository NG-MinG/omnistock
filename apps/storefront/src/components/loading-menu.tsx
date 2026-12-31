/** Khung của danh sách hàng sắp hiện, cùng chỗ với đầu trang, ô tìm, nút lọc và mặt hàng. */
export function LoadingMenu() {
  return (
    <div role="status" className="animate-pulse motion-reduce:animate-none">
      <span className="sr-only">Đang mở danh sách hàng…</span>
      <div className="h-16 border-b bg-card" />
      <div className="mx-auto grid max-w-6xl gap-3 px-4 pt-2">
        <div className="flex gap-2">
          <div className="size-11 shrink-0 rounded-lg bg-card md:w-44" />
          <div className="h-11 min-w-0 flex-1 rounded-lg bg-secondary" />
        </div>
        <div className="h-6 w-1/3 rounded-paper bg-secondary" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => (
            <div key={key} className="rounded-tile bg-card">
              <div className="aspect-[4/3] rounded-t-tile bg-secondary" />
              <div className="grid gap-2.5 p-3">
                <div className="h-4 w-3/4 rounded-paper bg-secondary" />
                <div className="h-4 w-1/2 rounded-paper bg-secondary" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
