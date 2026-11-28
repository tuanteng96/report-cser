/* Nội dung nút "i" của từng ô: { desc: mô tả, formula: công thức, source: dữ liệu đọc từ bảng nào }
   Giữ khớp với SQL trong sql/khach-hang-tong-quan (build.cjs). */

// Định nghĩa dùng lại nhiều lần
const ACTIVE_SRC =
  'Orders (Status = finish, SenderID, StockID, CreateDate)\nOrderService (Status = done, MemberID, StockID, BookDate)\nMemberCheckin (MemberID, StockID, CreateDate)'
const ACTIVE_DEF =
  'Khách hoạt động = khách có ít nhất 1 trong 3: đơn hoàn thành, buổi dịch vụ đã làm (trừ thẻ), check-in — tại cơ sở đã chọn, trong kỳ.'
const PERIOD = 'Kỳ trước = khoảng ngày cùng độ dài, ngay trước kỳ đang xem.'

export const INFO = {
  /* ===== Tổng quan ===== */
  totalUnique: {
    desc: 'Tổng số hồ sơ khách hàng (không trùng) được tạo tại cơ sở, tính từ khi mở đến hết ngày cuối kỳ.',
    formula:
      'COUNT(Members.ID)\nWHERE ByStockID ∈ cơ sở đã chọn AND CreateDate ≤ cuối kỳ\n% = so với số hồ sơ đến đầu kỳ.',
    source: 'Members (ID, ByStockID, CreateDate)'
  },
  newCustomers: {
    desc: 'Khách có đơn hàng hoàn thành ĐẦU TIÊN (trong toàn bộ lịch sử) rơi vào kỳ, và đơn đầu đó mua tại cơ sở đã chọn.',
    formula: `Với mỗi khách: đơn đầu = đơn hoàn thành có CreateDate nhỏ nhất.\nCOUNT(khách) WHERE ngày đơn đầu ∈ kỳ AND cơ sở đơn đầu ∈ cơ sở đã chọn.\n${PERIOD}`,
    source: 'Orders (SenderID, StockID, CreateDate, Status = finish)'
  },
  active: {
    desc: 'Số khách có đến spa trong kỳ: mua hàng, làm dịch vụ (trừ thẻ) hoặc check-in.',
    formula: `${ACTIVE_DEF}\nCOUNT(DISTINCT khách) từ 3 nguồn gộp lại.\nQuay lại = khách hoạt động − khách mới.`,
    source: ACTIVE_SRC
  },
  retention: {
    desc: 'Trong số khách hoạt động ở kỳ trước, bao nhiêu % tiếp tục quay lại trong kỳ này.',
    formula: `Tỷ lệ = (khách HĐ kỳ trước ∩ khách HĐ kỳ này) / khách HĐ kỳ trước × 100.\nMũi tên = chênh lệch điểm % so với tỷ lệ của kỳ trước.\n${PERIOD}`,
    source: ACTIVE_SRC
  },
  arpu: {
    desc: 'Mỗi khách có mua hàng trong kỳ chi trung bình bao nhiêu tiền.',
    formula:
      'ARPU = SUM(Orders.ToPay) / COUNT(DISTINCT SenderID)\nchỉ tính đơn hoàn thành tại cơ sở trong kỳ.',
    source: 'Orders (ToPay, SenderID, StockID, CreateDate, Status = finish)'
  },
  aov: {
    desc: 'Giá trị trung bình của một đơn hàng hoàn thành trong kỳ.',
    formula:
      'AOV = SUM(Orders.ToPay) / COUNT(Orders.ID)\nchỉ tính đơn hoàn thành tại cơ sở trong kỳ.',
    source: 'Orders (ID, ToPay, StockID, CreateDate, Status = finish)'
  },
  appUsers: {
    desc: 'Số khách đã từng đăng nhập App (lũy kế đến cuối kỳ) trong hồ sơ khách của cơ sở.',
    formula:
      'COUNT(DISTINCT AppHistory.AccID)\nWHERE AccType = M AND CreateDate ≤ cuối kỳ\nAND khách thuộc cơ sở (Members.ByStockID).\n% = trên tổng hồ sơ khách.',
    source: 'AppHistory (AccID, AccType, CreateDate)\nMembers (ID, ByStockID)'
  },
  churn: {
    desc: 'Khách từng đến nhưng đã lâu không quay lại — có nguy cơ rời bỏ. Mũi tên giảm là tốt.',
    formula:
      'Lần đến cuối = MAX(ngày) của đơn hoàn thành / buổi DV đã làm / check-in tại cơ sở.\nCOUNT(khách) WHERE 60 ngày < (cuối kỳ − lần đến cuối) ≤ 180 ngày.',
    source: ACTIVE_SRC
  },
  visitFreq: {
    desc: 'Trung bình mỗi khách hoạt động đến spa bao nhiêu lần trong kỳ (kể cả chỉ đến trừ thẻ).',
    formula:
      'Lượt đến = số NGÀY khác nhau khách có hoạt động (1 ngày nhiều giao dịch tính 1 lượt).\nTần suất = SUM(lượt đến) / COUNT(khách hoạt động).',
    source: ACTIVE_SRC
  },
  wallet: {
    desc: 'Khách còn tiền trả trước: số dư ví điện tử hoặc thẻ tiền. Là số dư HIỆN TẠI, không thay đổi theo kỳ.',
    formula:
      'COUNT(khách) WHERE nap_vi + the_tien_kha_dung > 0\nTổng dư = SUM(nap_vi + the_tien_kha_dung).',
    source:
      'Members.Present (JSON: nap_vi, the_tien_kha_dung)\nMembers.ByStockID'
  },
  routine: o => ({
    desc: 'Khách làm dịch vụ đều đặn trong kỳ (nhóm khách nền, đến thường xuyên).',
    formula: `Ngưỡng = 2 buổi / 30 ngày → kỳ ${o?.Days || '?'} ngày cần ≥ ${
      o?.RoutineMin || '?'
    } buổi.\nCOUNT(khách) WHERE số buổi dịch vụ đã làm trong kỳ ≥ ngưỡng.`,
    source:
      'OrderService (MemberID, StockID, BookDate, Status = done, IsPending = 0)'
  }),
  appConv: {
    desc: 'Số đơn hàng và lịch hẹn do KHÁCH TỰ TẠO trên App / web, không qua nhân viên.',
    formula:
      'COUNT(Orders WHERE UserID = 0 AND Status ≠ cancel)\n+ COUNT(MemberBook WHERE UserID = 0)\ntạo trong kỳ tại cơ sở.',
    source:
      'Orders (UserID, Status, StockID, CreateDate)\nMemberBook (UserID, MemberID, StockID, CreateDate)'
  },
  trend12: {
    desc: 'Diễn biến khách 12 tháng gần nhất (đến tháng cuối kỳ). Bấm vào tháng để xem danh sách.',
    formula:
      'Khách mới (cột xanh) = khách có đơn hoàn thành đầu tiên trong tháng.\nTổng khách HĐ (vùng tím) = khách hoạt động trong tháng.\nKhách quay lại (đường vàng) = tổng HĐ − khách mới.',
    source: ACTIVE_SRC
  },
  sources: {
    desc: 'Khách hoạt động trong kỳ đến từ nguồn nào (Facebook, giới thiệu, vãng lai…).',
    formula:
      'Khách hoạt động trong kỳ, GROUP BY Members.Source.\nNguồn trống → "Không xác định". % = trên tổng khách hoạt động.',
    source: `Members (Source)\n${ACTIVE_SRC}`
  },

  /* ===== Chân dung ===== */
  gender: {
    desc: 'Tỷ lệ nam / nữ trong số khách hoạt động của kỳ.',
    formula:
      'Khách hoạt động trong kỳ, GROUP BY Gender\n(0 = Nữ, 1 = Nam, -1 hoặc trống = Chưa nhập).',
    source: `Members (Gender)\n${ACTIVE_SRC}`
  },
  age: {
    desc: 'Khách hoạt động trong kỳ chia theo nhóm tuổi.',
    formula:
      'Tuổi = năm cuối kỳ − năm sinh.\nNhóm: <18, 18-24, 25-34, 35-44, 45+; không có ngày sinh → Chưa nhập.',
    source: `Members (BirthDate)\n${ACTIVE_SRC}`
  },
  tier: {
    desc: 'Khách hoạt động trong kỳ theo hạng thành viên HIỆN TẠI.',
    formula:
      'Hạng = bản ghi MemberInGroup mới nhất của khách → tên hạng.\nKhông có hạng → "Chưa phân hạng".',
    source: `MemberInGroup (MemberID, MemberGroupID)\nMemberGroups (ID, Title)\n${ACTIVE_SRC}`
  },
  job: {
    desc: 'Khách hoạt động trong kỳ theo nghề nghiệp.',
    formula:
      'Khách hoạt động trong kỳ, GROUP BY Members.Jobs.\nTrống → "Chưa nhập".\nLưu ý: đang thiếu data để xử lý — hầu hết hồ sơ khách chưa nhập nghề nghiệp.',
    source: `Members (Jobs)\n${ACTIVE_SRC}`
  },
  tierTable: {
    desc: 'So sánh hiệu quả kinh doanh giữa các hạng thành viên trong kỳ.',
    formula:
      'Tỷ trọng khách = khách của hạng / tổng khách HĐ.\nDoanh số = SUM(Orders.ToPay) của khách trong hạng.\nTỷ trọng DS = DS hạng / tổng DS.\nAOV = DS / số đơn. Đơn/khách = số đơn / khách có đơn.',
    source: 'Orders (ToPay, Status = finish)\nMemberInGroup, MemberGroups'
  },

  /* ===== Tăng trưởng & Giữ chân ===== */
  returnN: d => ({
    desc: `Trong số khách mới, bao nhiêu % quay lại lần 2 trong vòng ${d} ngày sau đơn đầu.`,
    formula: `Nhóm theo dõi = khách có đơn đầu trong kỳ lùi về ${d} ngày (để mọi khách đều đủ ${d} ngày theo dõi).\nQuay lại = có đơn / buổi DV / check-in từ ngày hôm sau đơn đầu đến hết ${d} ngày.\nTỷ lệ = khách quay lại / khách trong nhóm × 100.`,
    source: ACTIVE_SRC
  }),
  cohort: {
    desc: 'Theo dõi từng nhóm khách mới (theo tháng mua lần đầu) còn quay lại bao nhiêu % ở các tháng sau. Bấm ô để xem khách.',
    formula:
      'M0 = tháng có đơn hoàn thành đầu tiên (6 tháng gần nhất).\nÔ Mk = số khách của nhóm có hoạt động ở tháng thứ k / số khách của nhóm × 100.',
    source: ACTIVE_SRC
  },
  forgotCards: {
    desc: 'Khách đã trả tiền trước (còn buổi liệu trình hoặc thẻ tiền) nhưng hơn 60 ngày chưa quay lại. Số dư HIỆN TẠI.',
    formula:
      'Buổi còn = buổi chưa làm (Status trống, IsPending = 0), còn hạn, không tính bảo hành / phụ phí.\nCOUNT(khách) có buổi còn hoặc thẻ tiền > 0, và không có hoạt động trong 60 ngày gần nhất.\nTổng tồn = SUM(giá buổi còn lại: OrderService.Cost) + thẻ tiền khả dụng.',
    source: `OrderService (MemberID, Status, IsPending, EndDate, Cost, IsWarrant, IsAddFee)\nMembers.Present (the_tien_kha_dung)\n${ACTIVE_SRC}`
  },
  expiring: {
    desc: 'Khách sắp dùng hết thẻ liệu trình hoặc thẻ sắp hết hạn — tệp tốt để tư vấn mua thêm.',
    formula:
      'Theo từng thẻ (OrderItemID): số buổi còn ≤ 2\nhoặc có buổi còn lại hết hạn trong 30 ngày tới.\nCOUNT(DISTINCT khách).',
    source: 'OrderService (MemberID, OrderItemID, Status, IsPending, EndDate)'
  },
  badDebt: {
    desc: 'Khách còn nợ tiền và đã hơn 60 ngày không quay lại. Số dư HIỆN TẠI.',
    formula:
      'COUNT(khách) WHERE công nợ (no) > 0\nAND không có hoạt động trong 60 ngày gần nhất.\nNợ = SUM(no). Tổng nợ = mọi khách đang nợ.',
    source: `Members.Present (JSON: no)\n${ACTIVE_SRC}`
  },

  /* ===== Hành vi & Chi tiêu ===== */
  leadZero: {
    desc: 'Hồ sơ khách mới tạo trong kỳ nhưng chưa phát sinh đơn hàng nào (khách tiềm năng chưa chuyển đổi).',
    formula:
      'COUNT(Members tạo trong kỳ tại cơ sở)\nWHERE không có Orders hoàn thành nào.',
    source:
      'Members (ID, ByStockID, CreateDate)\nOrders (SenderID, Status = finish)'
  },
  leadFree: {
    desc: 'Khách chỉ dùng đúng 1 lần miễn phí (đơn 0đ) và chưa mua gì thêm.',
    formula:
      'Khách có đơn trong kỳ\nAND toàn bộ lịch sử chỉ có 1 đơn hoàn thành\nAND tổng ToPay = 0.',
    source: 'Orders (SenderID, ToPay, Status = finish)'
  },
  singleSession: {
    desc: 'Khách có mua trong kỳ, đã từng mua dịch vụ nhưng chưa bao giờ mua thẻ liệu trình hay thẻ tiền.',
    formula:
      'Thẻ liệu trình = dòng dịch vụ sinh ra nhiều buổi hơn số lượng mua (OrderService / Qty > 1), hoặc thẻ tiền (ProdOrService = 4).\nCOUNT(khách có đơn trong kỳ) WHERE từng mua DV AND chưa từng mua thẻ.',
    source:
      'OrderItems (OrderID, ProdOrService, Qty)\nOrderService (OrderItemID)\nOrders (Status = finish)'
  },
  serviceOnly: {
    desc: 'Khách có mua trong kỳ, chỉ dùng dịch vụ, chưa bao giờ mua sản phẩm — cơ hội bán thêm sản phẩm.',
    formula:
      'COUNT(khách có đơn trong kỳ)\nWHERE từng mua dịch vụ (ProdOrService = 1)\nAND chưa từng mua sản phẩm (ProdOrService = 0).',
    source:
      'OrderItems (OrderID, ProdOrService)\nOrders (SenderID, Status = finish)'
  },
  avgTx: {
    desc: 'Trung bình mỗi khách mua bao nhiêu đơn trong kỳ.',
    formula:
      'Tần suất = COUNT(đơn hoàn thành) / COUNT(DISTINCT khách có đơn) trong kỳ.',
    source: 'Orders (ID, SenderID, StockID, CreateDate, Status = finish)'
  },
  cltv: {
    desc: 'Giá trị trọn đời: trung bình mỗi khách đã chi cho spa từ trước đến nay (của nhóm khách mua trong kỳ).',
    formula:
      'AVG(da_chi_tieu) của các khách có đơn trong kỳ.\nda_chi_tieu = tổng tiền mặt / chuyển khoản / quẹt thẻ khách đã trả.',
    source:
      'Members.Present (JSON: da_chi_tieu)\nOrders (SenderID, Status = finish)'
  },
  crossSell: {
    desc: 'Tỷ lệ khách mua cả sản phẩm lẫn dịch vụ trong cùng kỳ.',
    formula:
      'Tỷ lệ = COUNT(khách mua SP AND DV/thẻ trong kỳ) / COUNT(khách có đơn trong kỳ) × 100.\nSP: ProdOrService = 0; DV/thẻ: ProdOrService = 1 hoặc 4.',
    source:
      'OrderItems (OrderID, ProdOrService)\nOrders (SenderID, Status = finish, CreateDate)'
  },
  returningSplit: {
    desc: 'Khách quay lại (không phải khách mới trong kỳ) đến spa để làm gì.',
    formula:
      'Chỉ trừ thẻ = có buổi DV đã làm, không có đơn.\nChỉ mua mới = có đơn, không làm buổi DV.\nCả hai = có cả đơn và buổi DV.',
    source: ACTIVE_SRC
  },
  mix: {
    desc: 'Khách có đơn trong kỳ mua loại gì: chỉ dịch vụ / thẻ, chỉ sản phẩm, hay cả hai.',
    formula:
      'Theo các dòng đơn hoàn thành trong kỳ của khách:\nSP: ProdOrService = 0; DV/thẻ: ProdOrService = 1 hoặc 4.',
    source:
      'OrderItems (OrderID, ProdOrService)\nOrders (SenderID, Status = finish, CreateDate)'
  },
  spend: {
    desc: 'Số khách theo mức chi tiêu trong kỳ. Bấm cột để xem danh sách.',
    formula:
      'Chi tiêu = SUM(Orders.ToPay) của khách trong kỳ.\nMức: < 1 Tr, 1–3 Tr, 3–5 Tr, 5–10 Tr, > 10 Tr.',
    source: 'Orders (SenderID, ToPay, StockID, CreateDate, Status = finish)'
  },

  /* ===== So sánh cơ sở ===== */
  pickStocks: {
    desc: 'Chọn 2–5 cơ sở để so sánh. Danh sách gồm các cơ sở có khách hoạt động trong kỳ, xếp theo doanh số.',
    formula:
      'Khách được tính cho cơ sở nơi khách mua / làm dịch vụ / check-in (một khách có thể thuộc nhiều cơ sở).',
    source: ACTIVE_SRC
  },
  stockNewRet: {
    desc: 'Số khách mới và khách quay lại của từng cơ sở trong kỳ. Bấm cột để xem danh sách.',
    formula:
      'Khách mới = đơn hoàn thành đầu tiên của khách nằm trong kỳ, tại cơ sở đó.\nQuay lại = khách hoạt động tại cơ sở − khách mới.',
    source: ACTIVE_SRC
  },
  stockScatter: {
    desc: 'Đặt các cơ sở lên cùng một biểu đồ: càng lên trên-phải càng tốt (giữ chân cao, doanh số lớn).',
    formula:
      'Trục ngang = tỷ lệ giữ chân của cơ sở (khách kỳ trước quay lại kỳ này).\nTrục dọc = SUM(Orders.ToPay) tại cơ sở trong kỳ.',
    source: ACTIVE_SRC
  },
  stockTable: {
    desc: 'So sánh ngang các chỉ số chính giữa các cơ sở đã chọn. Bấm số để xem danh sách khách.',
    formula:
      'Khách HĐ, khách mới, quay lại, giữ chân, doanh số, AOV: như tab Tổng quan nhưng tính riêng từng cơ sở.\nHồ sơ khách = Members.ByStockID.\nTỷ lệ cài App = khách đã dùng App / hồ sơ khách.',
    source: `${ACTIVE_SRC}\nMembers (ByStockID), AppHistory (AccID)`
  },

  /* ===== RFM ===== */
  rfm: {
    desc: 'Chia khách thành các nhóm theo hành vi mua 365 ngày gần nhất, kèm gợi ý chăm sóc cho từng nhóm.',
    formula:
      'R = số ngày từ lần mua cuối; F = số đơn; M = tổng tiền.\nMỗi chỉ số chia 5 nhóm bằng nhau → điểm 1–5.\nVIP: R≥4 & F≥4 · Trung thành: R≥3 & F≥3 · Khách mới: R≥4 & 1 đơn · Tiềm năng: R≥3 · Có nguy cơ mất: R≤2 & F≥3 · Ngủ đông: còn lại.',
    source:
      'Orders (SenderID, ToPay, CreateDate, StockID, Status = finish) — 365 ngày đến hết kỳ'
  },

  /* ===== App & Loyalty ===== */
  installRate: {
    desc: 'Tỷ lệ khách của cơ sở đã cài và đăng nhập App.',
    formula:
      'Tỷ lệ = COUNT(DISTINCT AppHistory.AccID) / COUNT(Members) × 100 (lũy kế đến cuối kỳ).\nMũi tên = chênh lệch điểm % so với đầu kỳ.',
    source:
      'AppHistory (AccID, AccType = M, CreateDate)\nMembers (ID, ByStockID, CreateDate)'
  },
  mau: {
    desc: 'Số khách còn mở App trong 30 ngày gần nhất (người dùng hoạt động hằng tháng).',
    formula:
      'COUNT(khách) WHERE lần dùng App cuối (MAX UpdateDate) trong 30 ngày tính đến cuối kỳ.',
    source: 'AppHistory (AccID, AccType = M, UpdateDate, CreateDate)'
  },
  appBookings: {
    desc: 'Số lịch hẹn khách tự đặt trên App / web trong kỳ.',
    formula:
      'COUNT(MemberBook) WHERE UserID = 0 (khách tự tạo), tạo trong kỳ tại cơ sở.\nSố khách = COUNT(DISTINCT MemberID).',
    source: 'MemberBook (MemberID, UserID, StockID, CreateDate)'
  },
  rewards: {
    desc: 'Số khách đã dùng điểm / sao để đổi lấy voucher (quà) trong kỳ.',
    formula:
      'COUNT(DISTINCT Voucher.MemberID)\nWHERE MemberID > 0 AND Title chứa "Đổi quà" hoặc "Đổi sao"\nAND CreateDate (ngày đổi) trong kỳ, khách thuộc cơ sở (Members.ByStockID).\nLượt đổi = COUNT(Voucher).',
    source: 'Voucher (MemberID, Title, CreateDate)\nMembers (ByStockID)'
  },
  minigame: {
    desc: 'Số khách nhận giải từ minigame trong kỳ (mỗi giải là một bản ghi có hạn sử dụng).',
    formula:
      'COUNT(DISTINCT Contact.MemberID)\nWHERE EndDate IS NOT NULL (hạn giải thưởng) AND MemberID > 0\nAND CreateDate trong kỳ AND StockID ∈ cơ sở.\nSố giải = COUNT(Contact); đã dùng = Status = 3 (0 = chưa dùng).\nDepartmentID = mã chương trình minigame.',
    source:
      'Contact (MemberID, EndDate, Status, DepartmentID, StockID, CreateDate)'
  },
  funnel: {
    desc: 'Khách đi qua từng bước sử dụng App như thế nào. Bấm thanh để xem danh sách.',
    formula:
      'Hồ sơ khách → Đã dùng App (AppHistory) → Đang đăng nhập (NotiToken, chưa đăng xuất) → Mở App 30 ngày → Tự đặt lịch trong kỳ.\n% bước 2 tính trên hồ sơ; các bước sau tính trên số user App.',
    source:
      'Members, AppHistory, NotiToken (AccID, AccType = M, IsLogout), MemberBook (UserID = 0)'
  },
  tierMoves: {
    desc: 'Số khách được lên hạng / bị hạ hạng thành viên trong kỳ.',
    formula:
      'Mỗi lần xếp hạng mới (SetGroupID > 0) trong kỳ:\nHạ hạng nếu điểm hạng mới < điểm hạng ngay trước đó; còn lại là lên hạng.\nĐếm số khách; % so với kỳ trước.',
    source:
      'MemberGroupHistory (MemberID, SetGroupID, SetGroupTitle, SetGroupPoint, RemoveGroupPoint, CreateDate)'
  }
}
