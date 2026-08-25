import { useState } from "react";
import { supabase } from "../lib/supabase";

const URGENCY = {
  today: { label: "Today",     dot: "bg-red-500",   text: "text-red-400" },
  week:  { label: "This week", dot: "bg-amber-500", text: "text-amber-400" },
  later: { label: "Later",     dot: "bg-gray-500",  text: "text-gray-500" },
};

export default function TodoPanel({ todos, onUpdate }) {
  const [reminder, setReminder] = useState("");

  async function addReminder() {
    if (!reminder.trim()) return;
    const { data } = await supabase
      .from("todos")
      .insert({ task: reminder.trim(), urgency: "later", implicit: false, done: false })
      .select()
      .single();
    if (data) onUpdate([...todos, data]);
    setReminder("");
  }

  async function toggleDone(id, done) {
    onUpdate(todos.map((t) => (t.id === id ? { ...t, done } : t)));
    await supabase.from("todos").update({ done }).eq("id", id);
  }

  const open = todos.filter((t) => !t.done);
  const done = todos.filter((t) => t.done);

  return (
    <div className="bg-navy-900 border border-navy-600 rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <h3 className="text-sm font-semibold text-white">TODOs & reminders</h3>
        </div>
        {open.length > 0 && (
          <span className="text-xs bg-navy-700 text-gray-400 px-2 py-0.5 rounded-full">{open.length} open</span>
        )}
      </div>

      {/* Add reminder */}
      <div className="flex gap-2">
        <input
          value={reminder}
          onChange={(e) => setReminder(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addReminder()}
          placeholder="Add a reminder..."
          className="flex-1 bg-navy-800 border border-navy-600 rounded-lg px-3 py-1.5 text-xs text-gray-200 placeholder:text-gray-600 focus:outline-none focus:border-cyan-700"
        />
        <button
          onClick={addReminder}
          className="bg-cyan-600 hover:bg-cyan-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
        >
          Add
        </button>
      </div>

      {/* Open todos */}
      <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-thin">
        {open.map((todo) => {
          const urg = URGENCY[todo.urgency] || URGENCY.later;
          return (
            <div key={todo.id} className="flex gap-2.5 items-start">
              <input
                type="checkbox"
                checked={false}
                onChange={() => toggleDone(todo.id, true)}
                className="mt-0.5 w-3.5 h-3.5 rounded accent-cyan-500 cursor-pointer shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-200 leading-snug">{todo.task}</p>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  {todo.company && (
                    <span className="text-[10px] bg-navy-700 text-gray-400 px-1.5 py-0.5 rounded">{todo.company}</span>
                  )}
                  {todo.implicit && (
                    <span className="text-[10px] bg-cyan-900/40 text-cyan-400 border border-cyan-800/40 px-1.5 py-0.5 rounded">AI suggested</span>
                  )}
                  {todo.urgency !== "later" && (
                    <span className={`text-[10px] ${urg.text}`}>· due {urg.label}</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {open.length === 0 && (
          <p className="text-xs text-gray-600 text-center py-2">No open items</p>
        )}
      </div>

      {/* Completed */}
      {done.length > 0 && (
        <>
          <div className="border-t border-navy-700 pt-2">
            <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-2">Completed</p>
            <div className="space-y-1.5 max-h-32 overflow-y-auto scrollbar-thin">
              {done.slice(0, 5).map((todo) => (
                <div key={todo.id} className="flex gap-2 items-start opacity-40">
                  <input type="checkbox" checked onChange={() => toggleDone(todo.id, false)}
                    className="mt-0.5 w-3.5 h-3.5 accent-cyan-500 cursor-pointer shrink-0" />
                  <p className="text-xs text-gray-400 line-through leading-snug">{todo.task}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
