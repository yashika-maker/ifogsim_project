package src;
import java.util.ArrayList;
import java.util.List;

import org.fog.application.AppEdge;
import org.fog.application.AppLoop;
import org.fog.application.Application;
import org.fog.application.selectivity.FractionalSelectivity;
import org.fog.entities.Tuple;

public class ApplicationBuilder {

    public Application buildApplication(String appId, int userId) {
        Application application = Application.createApplication(appId, userId);

        application.addAppModule("client-module", 10);
        application.addAppModule("fog-processor", 10);
        application.addAppModule("cloud-analytics", 10);

        application.addAppEdge("TEMP", "client-module", 1000, 500, "TEMP", Tuple.UP, AppEdge.SENSOR);
        application.addAppEdge("HUMIDITY", "client-module", 1000, 500, "HUMIDITY", Tuple.UP, AppEdge.SENSOR);
        application.addAppEdge("SMOKE", "client-module", 1000, 500, "SMOKE", Tuple.UP, AppEdge.SENSOR);
        application.addAppEdge("MOTION", "client-module", 1000, 500, "MOTION", Tuple.UP, AppEdge.SENSOR);

        application.addAppEdge("client-module", "fog-processor", 2000, 500, "RAW_DATA", Tuple.UP, AppEdge.MODULE);
        application.addAppEdge("fog-processor", "cloud-analytics", 3000, 1000, "PROCESSED_DATA", Tuple.UP, AppEdge.MODULE);
        application.addAppEdge("fog-processor", "ALARM", 500, 100, "ALARM", Tuple.DOWN, AppEdge.ACTUATOR);

        application.addTupleMapping("client-module", "TEMP", "RAW_DATA", new FractionalSelectivity(1.0));
        application.addTupleMapping("client-module", "HUMIDITY", "RAW_DATA", new FractionalSelectivity(1.0));
        application.addTupleMapping("client-module", "SMOKE", "RAW_DATA", new FractionalSelectivity(1.0));
        application.addTupleMapping("client-module", "MOTION", "RAW_DATA", new FractionalSelectivity(1.0));

        application.addTupleMapping("fog-processor", "RAW_DATA", "PROCESSED_DATA", new FractionalSelectivity(1.0));
        application.addTupleMapping("fog-processor", "RAW_DATA", "ALARM", new FractionalSelectivity(0.3));

        List<AppLoop> loops = new ArrayList<>();
        loops.add(new AppLoop(new ArrayList<String>() {{
            add("TEMP");
            add("client-module");
            add("fog-processor");
            add("cloud-analytics");
        }}));
        loops.add(new AppLoop(new ArrayList<String>() {{
            add("SMOKE");
            add("client-module");
            add("fog-processor");
            add("ALARM");
        }}));

        application.setLoops(loops);
        return application;
    }
}
