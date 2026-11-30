interface Props {
  className?: string
}

/**
 * Minh họa góc chéo 3/4 trên nền tối (đồng bộ với LandingView và khung camera):
 * - Người tập chống đẩy trên thảm theo trục chéo.
 * - Điện thoại đặt nằm ngang, sát sàn ở bên cạnh ngang hông.
 * - Nón camera quét ngang bao trọn từ đầu đến mũi chân.
 * - Chỉ dùng token cố định (`stage`, `skeleton-bone`, `skeleton-joint`, `chart-neutral`) để đẹp ở cả Sáng/Tối.
 */
export default function SetupIllustration({ className }: Props) {
  return (
    <div className={className}>
      <div className="setup-stage">
        <div className="setup-stage-head">
          <span className="setup-stage-tag">
            <span className="setup-stage-dot" aria-hidden="true" />
            GÓC QUAY CHUẨN
          </span>
          <span className="setup-stage-meta">Ngang hông · Cách ~2m</span>
        </div>

        <svg
          viewBox="0 0 360 198"
          width="100%"
          role="img"
          aria-label="Góc nhìn chéo 3/4: điện thoại đặt nằm ngang sát sàn ở bên cạnh ngang hông người tập, cách khoảng 2 mét, chùm camera thấy trọn từ đầu đến chân"
          style={{ display: 'block' }}
        >
          {/* Thảm tập phối cảnh 3/4 (chân ở trái-dưới, đầu ở phải-trên) */}
          <polygon
            points="56,104 246,44 276,80 86,140"
            fill="var(--color-skeleton-joint)"
            fillOpacity="0.06"
            stroke="var(--color-skeleton-joint)"
            strokeOpacity="0.24"
            strokeWidth="1.25"
          />

          {/* Bóng mờ thân người trên thảm */}
          <line
            x1="88"
            y1="118"
            x2="232"
            y2="72"
            stroke="var(--color-skeleton-joint)"
            strokeOpacity="0.14"
            strokeWidth="10"
            strokeLinecap="round"
          />

          {/* Nón quan sát camera từ ống kính (212, 155) quét ngang phủ trọn đầu–chân */}
          <polygon
            points="212,155 68,118 256,42"
            fill="var(--color-skeleton-bone)"
            fillOpacity="0.11"
            stroke="var(--color-skeleton-bone)"
            strokeOpacity="0.65"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />

          {/* Đường dóng ngang hông từ vị trí điện thoại tới tâm hông trên thảm */}
          <line
            x1="208"
            y1="168"
            x2="156"
            y2="96"
            stroke="var(--color-skeleton-bone)"
            strokeOpacity="0.55"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
          <text
            x="190"
            y="134"
            fill="var(--color-skeleton-bone)"
            fontSize="10.5"
            fontFamily="inherit"
            fontWeight="600"
          >
            ~2m
          </text>

          {/* ===== NGƯỜI TẬP CHỐNG ĐẨY (KHUNG XƯƠNG 3/4) ===== */}
          <g>
            {/* Cánh tay xa (vai -> khuỷu -> cổ tay chạm thảm) */}
            <polyline
              points="201,40 200,54 202,69"
              fill="none"
              stroke="var(--color-skeleton-bone)"
              strokeOpacity="0.55"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="202" cy="69" r="2.2" fill="var(--color-skeleton-joint)" fillOpacity="0.6" />

            {/* Chân xa: hông -> gối -> mũi chân */}
            <polyline
              points="156,77 120,91 82,112"
              fill="none"
              stroke="var(--color-skeleton-bone)"
              strokeOpacity="0.6"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Vai ngang nối 2 khớp vai */}
            <line
              x1="201"
              y1="40"
              x2="212"
              y2="54"
              stroke="var(--color-skeleton-bone)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />

            {/* Trục thân chính: cổ -> vai -> hông -> gối gần -> mũi chân gần */}
            <polyline
              points="224,38 206,47 156,77 127,99 89,121"
              fill="none"
              stroke="var(--color-skeleton-bone)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Cánh tay gần phía camera (vai gần -> khuỷu -> bàn tay) */}
            <polyline
              points="212,54 212,72 215,88"
              fill="none"
              stroke="var(--color-skeleton-bone)"
              strokeWidth="3.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Đầu người tập */}
            <circle
              cx="235"
              cy="33"
              r="9.5"
              fill="var(--color-stage)"
              stroke="var(--color-skeleton-bone)"
              strokeWidth="3"
            />

            {/* Các khớp chính */}
            <circle cx="206" cy="47" r="3.2" fill="var(--color-skeleton-joint)" />
            <circle cx="212" cy="54" r="3.4" fill="var(--color-skeleton-joint)" />
            <circle cx="212" cy="72" r="3" fill="var(--color-skeleton-joint)" />
            <circle cx="215" cy="88" r="2.8" fill="var(--color-skeleton-joint)" />
            <circle cx="156" cy="77" r="3.6" fill="var(--color-skeleton-joint)" />
            <circle cx="127" cy="99" r="3" fill="var(--color-skeleton-joint)" />
            <circle cx="89" cy="121" r="2.8" fill="var(--color-skeleton-joint)" />
          </g>

          {/* ===== ĐIỆN THOẠI ĐẶT SÁT SÀN ===== */}
          <g>
            {/* Vệt mặt sàn dưới chân máy */}
            <line
              x1="184"
              y1="178"
              x2="242"
              y2="160"
              stroke="var(--color-skeleton-joint)"
              strokeOpacity="0.28"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Điện thoại nằm ngang sát sàn, hướng màn hình & camera vào bên hông */}
            <polygon
              points="190,175 227,164 229,141 192,152"
              fill="var(--color-stage)"
              stroke="var(--color-skeleton-joint)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Màn hình điện thoại thu nhỏ */}
            <polygon
              points="194,171 223,162 225,145 196,154"
              fill="var(--color-skeleton-bone)"
              fillOpacity="0.18"
            />
            {/* Ống kính camera phát sáng xanh */}
            <circle cx="212" cy="155" r="3" fill="var(--color-skeleton-bone)" />
          </g>
        </svg>
      </div>
      <div className="prep-caption">
        <span>Sát sàn · Nằm ngang</span>
        <span>Quay ngang hông thấy cả người</span>
      </div>
    </div>
  )
}
