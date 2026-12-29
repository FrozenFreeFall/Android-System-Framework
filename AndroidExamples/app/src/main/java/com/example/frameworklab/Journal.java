package com.example.frameworklab;

import java.util.ArrayDeque;

/** 只在主线程写入。返回栈实验的多个实例共用一份记录。 */
final class Journal {
    private final ArrayDeque<String> events = new ArrayDeque<>();
    private final int capacity;
    private int sequence;

    Journal(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity");
        this.capacity = capacity;
    }

    void append(String message) {
        if (events.size() == capacity) events.removeLast();
        events.addFirst(++sequence + "  " + message);
    }

    String render() {
        return String.join("\n", events);
    }

    void clear() {
        sequence = 0;
        events.clear();
    }
}
