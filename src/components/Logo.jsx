import { Link } from 'react-router';
import Icon from './Icon.jsx';

export default function Logo() {
  return <Link className="logo" to="/"><i><Icon name="note" size={13} stroke={2.4} color="currentColor" /></i>InfoPad</Link>;
}
