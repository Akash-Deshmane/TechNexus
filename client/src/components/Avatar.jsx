import { DEFAULT_AVATAR } from '../constants';

export default function Avatar({ src, alt = 'User', size = 28, className = '', id }) {
  const resolved = src && src !== '/images/default.png' ? src : DEFAULT_AVATAR;

  return (
    <img
      id={id}
      src={resolved}
      alt={alt}
      width={size}
      height={size}
      className={className}
      style={
        id === 'profilePic'
          ? undefined
          : { width: size, height: size, borderRadius: '50%', objectFit: 'cover' }
      }
      onError={(e) => {
        if (!e.currentTarget.dataset.fallback) {
          e.currentTarget.dataset.fallback = '1';
          e.currentTarget.src = DEFAULT_AVATAR;
        }
      }}
    />
  );
}
