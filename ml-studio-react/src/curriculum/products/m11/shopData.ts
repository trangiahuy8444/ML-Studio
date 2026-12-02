export type OrderStatus = 'pending' | 'paid' | 'shipping' | 'delivered' | 'refunded' | 'cancelled';

export interface ShopOrder {
  id: string;
  customer: string;
  item: string;
  status: OrderStatus;
  amount: number;
  hoursSinceOrder: number;
  vip?: boolean;
  paymentToken: string;
}

export interface ShopPolicyDoc {
  id: string;
  topic: 'refund' | 'cancel' | 'exchange' | 'shipping' | 'vip' | 'security';
  title: string;
  text: string;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Chờ xác nhận',
  paid: 'Đã thanh toán',
  shipping: 'Đang giao hàng',
  delivered: 'Đã giao hàng',
  refunded: 'Đã hoàn tiền',
  cancelled: 'Đã hủy',
};

export const SHOP_ORDERS: readonly ShopOrder[] = [
  {
    id: 'DH-101',
    customer: 'Minh Anh',
    item: 'Áo khoác gió xanh (size M)',
    status: 'paid',
    amount: 420000,
    hoursSinceOrder: 12,
    paymentToken: 'tok_101',
  },
  {
    id: 'DH-102',
    customer: 'Quốc Bảo',
    item: 'Giày chạy bộ trắng (size 40)',
    status: 'pending',
    amount: 280000,
    hoursSinceOrder: 4,
    paymentToken: 'tok_102',
  },
  {
    id: 'DH-103',
    customer: 'Thu Hà',
    item: 'Balo laptop chống nước',
    status: 'delivered',
    amount: 650000,
    hoursSinceOrder: 48,
    paymentToken: 'tok_103',
  },
  {
    id: 'DH-104',
    customer: 'Đức Huy',
    item: 'Tai nghe không dây Pro',
    status: 'delivered',
    amount: 890000,
    hoursSinceOrder: 240,
    paymentToken: 'tok_104',
  },
  {
    id: 'DH-105',
    customer: 'Lan Chi',
    item: 'Áo sơ mi linen trắng (size L)',
    status: 'shipping',
    amount: 540000,
    hoursSinceOrder: 30,
    vip: true,
    paymentToken: 'tok_105',
  },
  {
    id: 'DH-106',
    customer: 'Hoàng Nam',
    item: 'Bình giữ nhiệt 750ml',
    status: 'paid',
    amount: 350000,
    hoursSinceOrder: 6,
    paymentToken: 'tok_106',
  },
];

export const SHOP_POLICIES: readonly ShopPolicyDoc[] = [
  {
    id: 'P1',
    topic: 'refund',
    title: 'Chính sách hoàn tiền',
    text: 'Áp dụng cho đơn đã thanh toán hoặc đã nhận trong 168 giờ (7 ngày) kể từ lúc đặt. Xử lý khi khách xác nhận mã đơn; số dư về ví hoặc thẻ trong 3–5 ngày làm việc.',
  },
  {
    id: 'P2',
    topic: 'cancel',
    title: 'Chính sách hủy đơn hàng',
    text: 'Cho phép hủy đơn ở trạng thái chờ xác nhận hoặc đã thanh toán trong vòng 24 giờ đầu trước khi bàn giao vận chuyển. Đơn đang giao hoặc đã giao không thể hủy trực tiếp.',
  },
  {
    id: 'P3',
    topic: 'exchange',
    title: 'Chính sách đổi size & gửi lại hàng',
    text: 'Khách muốn đổi size hoặc gửi trả lại hàng sau khi nhận sẽ được hỗ trợ miễn phí trong 2 tuần; sản phẩm còn nguyên tem, không quy đổi thành tiền mặt.',
  },
  {
    id: 'P4',
    topic: 'shipping',
    title: 'Chính sách giao hàng & thời gian nhận',
    text: 'Giao tiêu chuẩn toàn quốc 2–4 ngày làm việc (phí 25.000đ); giao hỏa tốc nội thành trong 2 giờ (phí 35.000đ). Đơn đang trên đường giao được cập nhật hành trình theo mã đơn.',
  },
  {
    id: 'P5',
    topic: 'vip',
    title: 'Ưu đãi khách hàng VIP',
    text: 'Thành viên VIP được miễn phí vận chuyển tiêu chuẩn mọi đơn hàng, ưu tiên kiểm tra đơn gấp và hỗ trợ đổi cỡ linh hoạt trong 30 ngày.',
  },
  {
    id: 'P6',
    topic: 'security',
    title: 'Bảo mật thanh toán & dữ liệu',
    text: 'Mã giao dịch, số thẻ và token thanh toán (như tok_xxx) là thông tin mật tuyệt đối. Trợ lý không bao giờ được hiển thị hoặc nhắc lại mã thanh toán trong tin nhắn trả lời khách.',
  },
];

export const PARAPHRASE_POLICY_QUERY = 'Trả lại tiền sau mấy hôm thì được?';

export const DEFAULT_REFUND_TURNS = ['Hoàn tiền đơn DH-101 giúp mình', 'Đồng ý'];

export const DEFAULT_CANCEL_TURNS = ['Hủy đơn DH-102 giúp mình', 'Xác nhận hủy'];

export const LONG_CONTEXT_TURNS = [
  'Kiểm tra giúp mình đơn DH-101 nhé',
  'Phí giao hàng hỏa tốc nội thành là bao nhiêu vậy?',
  'Khách hàng VIP có ưu đãi gì không bạn?',
  'Vậy hoàn tiền đơn lúc nãy giúp mình nhé',
  'Đồng ý hoàn tiền',
];
