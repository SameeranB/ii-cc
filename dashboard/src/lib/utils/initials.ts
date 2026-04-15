export function projectInitials(name: string): string {
	const words = name.split(/[-_ ]+/).filter(Boolean);
	if (words.length === 1) return words[0][0].toUpperCase();
	return (words[0][0] + words[1][0]).toUpperCase();
}
