---
name: react-composition
description: Cách chia và ghép thành phần React 19 để không phình cờ boolean - biến thể tường minh, children thay render props, trạng thái đặt đúng chỗ, compound component. Dùng khi tách thành phần lớn, thiết kế thành phần dùng chung, hoặc thấy props kiểu isX, showY, hideZ.
---

# Ghép thành phần React

> Nguồn: github.com/vercel-labs/agent-skills (`skills/composition-patterns`), commit 18e8440, giấy phép MIT (xem LICENSE). Đã dịch, rút gọn và sửa cho Omnistock.

Hiệu năng xem `react-best-practices`. Chỉ áp dụng khi đã có từ hai nơi dùng thật; đừng dựng khung cho tương lai.

## 1. Không thêm cờ để đổi hành vi

Mỗi cờ nhân đôi số trạng thái phải thử. `<Ticket kitchen compact showTotal={false} />` là ba thành phần đang trốn trong một.

Tách phần chung ra, rồi để mỗi nơi ghép thứ mình cần:

```tsx
<Ticket>
  <TicketHead>{line.orderLabel}</TicketHead>
  <KitchenLine line={line} />
  <Button>Nấu xong</Button>
</Ticket>
```

Cờ vẫn ổn khi nó là **trạng thái** (`disabled`, `busy`, `aria-current`), không phải kiểu dùng.

## 2. Biến thể có tên

`CancelCard` và `CashCard` cùng dùng `Card`, thay vì `<Card type="cancel">` rồi rẽ nhánh bên trong. Đọc tên là biết nó hiện gì.

## 3. `children` thay cho `renderX`

Dùng `children` hoặc prop nhận `ReactNode` (`action`, `picker`). Chỉ truyền hàm khi thành phần cha phải đưa dữ liệu xuống, như `StoreScope`.

## 4. Trạng thái ở đúng chỗ

- Một nơi dùng thì để tại đó. Hai anh em cùng cần thì đưa lên cha gần nhất. Xa hơn nữa mới dùng Context.
- Context chỉ phơi ra dữ liệu và hành động, không phơi cách cài đặt.
- Dữ liệu từ máy chủ ở TanStack Query; bộ lọc, tab ở URL. Không chép sang `useState`.
- Tính được từ thứ đang có thì tính lúc vẽ, không lưu thêm và không đồng bộ bằng `useEffect`.

## 5. React 19

- `ref` là prop thường, không cần `forwardRef`.
- Đọc Context bằng `use()` khi cần đọc có điều kiện.
- Có React Compiler hay không, đừng thêm `useMemo`, `useCallback` khi chưa đo thấy chậm.

## Khi nào tách file

Khi một phần có tên nghiệp vụ riêng hoặc trạng thái riêng, không phải vì số dòng. Tách theo việc (`OrderTicket`, `CategoryBar`), không theo hình (`LeftColumn`).
