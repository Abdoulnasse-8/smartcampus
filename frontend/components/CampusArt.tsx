import Icon from './Icon';
export default function CampusArt() {
  return <div className="campus-art" role="img" aria-label="Illustration architecturale du campus">
    <div className="campus-building" aria-hidden="true">{Array.from({length:12}, (_,i) => <span key={i} />)}</div>
    <div className="campus-art-label" aria-hidden="true"><div><p className="eyebrow">Un lieu pour chaque idée</p><p className="mt-1 text-sm">Se retrouver. Apprendre. Avancer.</p></div><Icon name="building" size={25} /></div>
  </div>;
}
