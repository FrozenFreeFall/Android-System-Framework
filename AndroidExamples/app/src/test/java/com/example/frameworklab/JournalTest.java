package com.example.frameworklab;

import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class JournalTest {
    @Test public void newestFirstAndBounded() {
        Journal log = new Journal(2);
        log.append("A");
        log.append("B");
        log.append("C");
        assertEquals("3  C\n2  B", log.render());
    }

    @Test public void clearResetsNumbers() {
        Journal log = new Journal(4);
        log.append("old");
        log.clear();
        assertEquals("", log.render());
        log.append("new");
        assertEquals("1  new", log.render());
    }

    @Test(expected = IllegalArgumentException.class)
    public void capacityMustBePositive() {
        new Journal(0);
    }
}
