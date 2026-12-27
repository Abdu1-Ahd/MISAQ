import { useNavigate } from 'react-router-dom'

/** A person tapped in a list opens in the circle. */
export function useOpenPerson(kametiId: string) {
  const navigate = useNavigate()
  return (member: string) => navigate(`/kameti/${kametiId}/manager?person=${member}`)
}
