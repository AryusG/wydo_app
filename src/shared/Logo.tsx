import darkLogo from '../assets/logo-dark.png';
import lightLogo from '../assets/logo-light.png';
import './logo.css';

/**
 * The school's lockup (shield, name, "WYDO School"). It follows the app's
 * theme, not the device: in dark mode the lettering turns white.
 */
export function Logo({height = 40}: {height?: number}) {
  const width = Math.round((height * 310) / 83);
  return (
    <>
      <img className="logo-light" src={lightLogo} alt="Cello Accelerator, a WYDO School" height={height} width={width} />
      <img className="logo-dark" src={darkLogo} alt="Cello Accelerator, a WYDO School" height={height} width={width} />
    </>
  );
}
