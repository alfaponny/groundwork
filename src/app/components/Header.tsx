import Image from 'next/image';
import Navbar from './Navbar';

export default function Header() {
  return (
    <header className="text-primary flex items-center justify-between px-4 pt-6 pb-2 sm:pt-15 sm:pr-10.75 sm:pb-2.5 sm:pl-18">
      <Image
        src="/karlogo.png"
        alt="Logotype"
        width={250}
        height={150}
        style={{ height: 'auto' }}
        className="dark:invert"
      />
      <Navbar />
    </header>
  );
}
