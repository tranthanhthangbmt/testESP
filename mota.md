# ĐẶC TẢ HỆ THỐNG: DASHBOARD GIÁM SÁT MÔI TRƯỜNG THỜI GIAN THỰC ĐA THÔNG SỐ (IoT ENV-MONITOR)

### 1. Tổng quan hệ thống (System Overview)
Hệ thống là một ứng dụng web dạng Single Page Application (SPA). Ứng dụng cho phép người dùng nhập tọa độ địa lý (Vĩ độ - Latitude, Kinh độ - Longitude). Dựa vào tọa độ này, hệ thống sẽ gọi API qua Internet để lấy hơn 20 thông số môi trường/thời tiết tại khu vực đó, cập nhật tự động định kỳ mỗi 60 giây và trực quan hóa dữ liệu bằng các biểu đồ sinh động. Hệ thống được lưu trữ và vận hành hoàn toàn miễn phí trên GitHub Pages.

### 2. Kiến trúc & Công nghệ (Tech Stack)
Do triển khai trên GitHub Pages, trang web chỉ chạy ở phía trình duyệt (Client-side) mà không cần Backend server.
*   **Giao diện (Frontend/UI):** HTML5, CSS3, tích hợp thư viện **Tailwind CSS** hoặc **Bootstrap** để thiết kế giao diện dạng lưới (Grid/Cards) chuẩn Dashboard, hiển thị tốt trên cả PC và Mobile (Responsive).
*   **Xử lý logic (Logic/Control):** JavaScript (ES6+), sử dụng hàm `fetch()` để gọi API đồng bộ dữ liệu. Hàm `setInterval()` được dùng để thiết lập bộ đếm tự động cập nhật sau mỗi 60,000ms.
*   **Trực quan hóa dữ liệu (Data Visualization):** Sử dụng thư viện **Chart.js** hoặc **ApexCharts**. Các thư viện này rất nhẹ và hỗ trợ vẽ biểu đồ đường (Line chart) cho nhiệt độ/độ ẩm, biểu đồ tròn (Pie chart) hoặc đồng hồ đo (Gauge) rất trực quan.
*   **Nguồn dữ liệu (Data Provider):** Sử dụng API công cộng. **Open-Meteo API** là lựa chọn tối ưu nhất vì cung cấp miễn phí, không yêu cầu API Key (bảo mật tốt khi đưa code lên GitHub công khai), và trả về hàng chục thông số môi trường chi tiết bao gồm cả dữ liệu đất và bức xạ mặt trời.
*   **Hosting:** GitHub Pages.

### 3. Danh sách thông số đo lường (20+ Tham số đề xuất)
Hệ thống sẽ phân loại các thông số thành 4 nhóm chính trên giao diện:
1.  **Nhóm Khí hậu cơ bản:** Nhiệt độ (°C), Nhiệt độ cảm nhận (Feels like), Độ ẩm tương đối (%), Điểm sương (Dew point).
2.  **Nhóm Ánh sáng & Bức xạ:** Cường độ bức xạ mặt trời (W/m² - đại diện cho cường độ ánh sáng), Chỉ số UV (UV Index), Thời gian mặt trời mọc/lặn.
3.  **Nhóm Khí quyển & Gió:** Áp suất khí quyển (hPa), Tốc độ gió (km/h), Hướng gió (°), Tốc độ gió giật (Gusts), Tầm nhìn xa (Visibility), Tỷ lệ mây che phủ (%).
4.  **Nhóm Chất lượng không khí & Mặt đất:** Chỉ số ô nhiễm (AQI), Nồng độ bụi mịn PM2.5, Bụi PM10, Lượng mưa dự kiến (mm), Nhiệt độ đất (Soil Temp), Độ ẩm đất (Soil Moisture) ở các độ sâu khác nhau (0-7cm, 7-28cm).

### 4. Luồng hoạt động của hệ thống (Workflow)
*   **Khởi tạo (Init):** Người dùng truy cập trang web. Giao diện mặc định nạp tọa độ cấu hình sẵn (ví dụ: Vĩ độ, Kinh độ của trường Đại học Đông Á phân hiệu Đắk Lắk: `Lat: 12.6667`, `Lon: 108.0383`).
*   **Tương tác (Input):** Người dùng có thể nhập `Lat` và `Lon` mới vào hai ô Input box và nhấn nút "Cập nhật".
*   **Cập nhật dữ liệu (Fetch Data):** Trình duyệt chạy mã JavaScript gọi HTTP GET request đến API của Open-Meteo.
*   **Xử lý (Parse) & Cập nhật UI:** Dữ liệu JSON trả về được tách ra. Các thẻ thông tin (Info Cards) hiển thị số liệu tức thời thay đổi trạng thái. Các đối tượng biểu đồ (Chart Objects) nhận thêm một điểm dữ liệu mới vào trục X (Thời gian), tạo hiệu ứng đường đồ thị chạy liên tục.
*   **Vòng lặp thời gian thực (Polling):** Bộ đếm thời gian kích hoạt, tự động lặp lại bước "Cập nhật dữ liệu" sau mỗi 60 giây để đảm bảo tính *Real-time*.

### 5. Thiết kế giao diện (UI Layout)
Trang web được chia làm 3 phân vùng (sections):
*   **Header (Vùng điều khiển):** Logo, tiêu đề trang, ô nhập Lat/Lon, nút "Lấy dữ liệu", và một đèn trạng thái nhỏ (chớp nháy xanh lá mỗi khi dữ liệu được tải thành công).
*   **Highlight Cards (Vùng thông số quan trọng):** 4-6 ô hình chữ nhật lớn nằm ngang hiển thị số to, rõ ràng cho các thông số tối quan trọng: Nhiệt độ, Độ ẩm, Cường độ sáng, Chất lượng không khí. Màu sắc các ô thay đổi theo mức độ (VD: Nhiệt độ > 35°C thì ô chuyển sang màu đỏ cánh sen cảnh báo).
*   **Analytics Dashboard (Vùng biểu đồ chi tiết):** Khu vực hiển thị 2-3 biểu đồ lớn:
    *   Biểu đồ đường (Line Chart): Theo dõi biến thiên của Nhiệt độ và Độ ẩm qua từng phút.
    *   Biểu đồ cột (Bar Chart): Thể hiện cường độ bức xạ và chỉ số UV.
    *   Danh sách lưới (Grid List): Hiển thị tất cả 20+ thông số còn lại.

### 6. Quy trình triển khai lên GitHub (Deployment Setup)
*   Sinh viên tạo một kho lưu trữ (Repository) mới trên GitHub với tên dạng `iot-dashboard`.
*   Viết code toàn bộ trong một tệp `index.html` (có thể kèm các file `style.css`, `script.js`).
*   Push code lên Repository.
*   Truy cập Settings > Pages > Chọn nhánh (branch) `main` làm nguồn (Source).
*   Sau vài phút, GitHub sẽ cung cấp một đường dẫn (URL) có dạng `https://<tên-người-dùng>.github.io/iot-dashboard`. Sinh viên có thể truy cập link này ở bất cứ đâu bằng điện thoại hoặc máy tính để giám sát thông số.