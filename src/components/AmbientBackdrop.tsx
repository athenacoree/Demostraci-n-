import React from 'react';

interface AmbientBackdropProps {
  ambientA: string;
  ambientB: string;
  ambientC: string;
  isDark: boolean;
}

export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({
  ambientA,
  ambientB,
  ambientC,
  isDark,
}) => {
  const opacityPrimary = isDark ? 0.55 : 0.72;
  const opacitySecondary = isDark ? 0.42 : 0.58;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Top-left atmospheric bloom */}
      <div
        className="ambient-blob-a absolute -top-36 -left-32 h-[540px] w-[540px] rounded-full blur-[110px] transition-[background-color] duration-[1100ms] ease-out sm:h-[680px] sm:w-[680px]"
        style={{
          backgroundColor: ambientA,
          opacity: opacityPrimary,
        }}
      />
      {/* Mid-right warm ambient bloom */}
      <div
        className="ambient-blob-b absolute top-[18%] -right-40 h-[520px] w-[520px] rounded-full blur-[120px] transition-[background-color] duration-[1100ms] ease-out sm:h-[660px] sm:w-[660px]"
        style={{
          backgroundColor: ambientB,
          opacity: opacitySecondary,
        }}
      />
      {/* Lower-center balancing bloom */}
      <div
        className="ambient-blob-a absolute -bottom-44 left-[28%] h-[460px] w-[460px] rounded-full blur-[130px] transition-[background-color] duration-[1100ms] ease-out sm:h-[580px] sm:w-[580px]"
        style={{
          backgroundColor: ambientC,
          opacity: opacitySecondary * 0.82,
        }}
      />
    </div>
  );
};
