# Upgrade from 0.x

Existing props keep working. A few things look or behave differently.

## Check these points

- **Stylesheet.** Import `react-modern-gantt/styles.css` in your app. The old path `react-modern-gantt/dist/index.css` still works.
- **Export.** Run `npm install html2canvas jspdf` if you use it. They are no longer installed automatically.
- **Today.** The current date is highlighted in the dates. Set `todayLabel="Today"` if you want the word back.
- **Colour classes.** Classes such as `bg-blue-500` for tasks only apply inside the chart now, so they no longer change the rest of your page.

## Shorter ways

The old props still work, but there is less to write now:

| Before                                | Now                                           |
| ------------------------------------- | --------------------------------------------- |
| Own update function in `onTaskUpdate` | `onTasksChange={setTasks}` or `useGanttState` |
| `darkMode`                            | `colorMode="dark"` or `"system"`              |
| `stackTasks`                          | `layout="stacked"`                            |
| `TaskService`, `CollisionService`     | Functions from `react-modern-gantt/core`      |

The [changelog](https://github.com/MikaStiebitz/React-Modern-Gantt/blob/master/CHANGELOG.md) has the full list.
