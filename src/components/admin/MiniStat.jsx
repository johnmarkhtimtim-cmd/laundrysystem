export default function MiniStat({ icon, title, value, onClick }) {
	return (
		<div
			className={onClick ? "mini-stat mini-stat-link" : "mini-stat"}
			onClick={onClick}
			role={onClick ? "button" : undefined}
			tabIndex={onClick ? 0 : undefined}
			onKeyDown={
				onClick
					? (event) => {
							if (event.key === "Enter" || event.key === " ") {
								event.preventDefault();
								onClick(event);
							}
					  }
					: undefined
			}
		>
			<span>{icon}</span>
			<div>
				<small>{title}</small>
				<strong>{value}</strong>
			</div>
		</div>
	);
}
