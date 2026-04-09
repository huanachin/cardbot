import Landing from "../components/Landing";

export default function Home() {
  return (
    <div className="w-full h-full bg-white">
      <div className="mx-auto h-full">
        <div className="flex flex-col lg:flex-row gap-6 h-full">
          <Landing />
        </div>
      </div>
    </div>
  );
}
